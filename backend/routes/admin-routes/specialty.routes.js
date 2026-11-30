const express = require('express');
const router = express.Router();
const Specialty = require('../../models/Specialty');
const { protect } = require('../../middleware/authMiddleware');
const { uploadImage } = require('../../middleware/uploadMiddleware');
const { uploadImage: uploadImageToCloud, deleteFromCloudinary, deleteFile, STANDARDS } = require('../../services/fileUploadService');
const { ROLES } = require('../../utils/constants');
const asyncHandler = require('../../middleware/asyncHandler');

// @desc    Get all specialties (including inactive)
// @route   GET /api/admin/specialties
// @access  Private (Admin)
router.get('/', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const specialties = await Specialty.find().sort({ sortOrder: 1, name: 1 }).lean();

    const Doctor = require('../../models/Doctor');
    const { APPROVAL_STATUS } = require('../../utils/constants');

    const specialtiesWithCounts = await Promise.all(specialties.map(async (specialty) => {
        const count = await Doctor.countDocuments({
            specialization: new RegExp(`^${specialty.name}$`, 'i'),
            status: APPROVAL_STATUS.APPROVED,
            isActive: true
        });
        return { ...specialty, doctorCount: count };
    }));

    res.status(200).json({
        success: true,
        data: specialtiesWithCounts,
    });
}));

// Accepts an array, a JSON array string or a comma separated string
const parseSymptoms = (value) => {
    if (value === undefined) return undefined;
    let list = value;
    if (typeof value === 'string') {
        try { list = JSON.parse(value); } catch { list = value.split(','); }
    }
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list
        .map((s) => String(s).trim())
        .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
        .slice(0, 50);
};

// @desc    Create a new specialty
// @route   POST /api/admin/specialties
// @access  Private (Admin)
router.post('/', protect(ROLES.ADMIN), uploadImage('icon'), asyncHandler(async (req, res) => {
    const { name, description, sortOrder } = req.body;
    const symptoms = parseSymptoms(req.body.symptoms) || [];

    let iconUrl = '';
    let iconPublicId = '';

    if (req.file) {
        const result = await uploadImageToCloud(req.file, 'healway/specialties', '', STANDARDS.SPECIALTY_ICON);
        iconUrl = result.url;
        iconPublicId = result.publicId;
    }

    const specialty = await Specialty.create({
        name,
        description,
        icon: iconUrl,
        iconPublicId,
        symptoms,
        sortOrder: sortOrder || 0,
    });

    res.status(201).json({
        success: true,
        data: specialty,
    });
}));

// @desc    Update a specialty
// @route   PUT /api/admin/specialties/:id
// @access  Private (Admin)
router.put('/:id', protect(ROLES.ADMIN), uploadImage('icon'), asyncHandler(async (req, res) => {
    const { name, description, isActive, sortOrder } = req.body;
    let specialty = await Specialty.findById(req.params.id);

    if (!specialty) {
        return res.status(404).json({ success: false, message: 'Specialty not found' });
    }

    let iconUrl = specialty.icon;
    let iconPublicId = specialty.iconPublicId;

    if (req.file) {
        // Delete old icon if exists
        if (specialty.iconPublicId) {
            // Delete from Cloudinary
            await deleteFromCloudinary(specialty.iconPublicId);
        } else if (specialty.icon && specialty.icon.startsWith('/uploads/')) {
            // Delete legacy local file
            try {
                await deleteFile(specialty.icon.replace('/uploads/', ''));
            } catch (error) {
                console.error('Failed to delete old local icon:', error);
            }
        }

        const result = await uploadImageToCloud(req.file, 'healway/specialties', '', STANDARDS.SPECIALTY_ICON);
        iconUrl = result.url;
        iconPublicId = result.publicId;
    }

    // Prepare update object
    const updateData = { name, description, icon: iconUrl, isActive, sortOrder };
    const symptoms = parseSymptoms(req.body.symptoms);
    if (symptoms !== undefined) updateData.symptoms = symptoms;
    if (iconPublicId) updateData.iconPublicId = iconPublicId;

    specialty = await Specialty.findByIdAndUpdate(
        req.params.id,
        updateData,
        { new: true, runValidators: true }
    );

    res.status(200).json({
        success: true,
        data: specialty,
    });
}));

// @desc    Delete a specialty
// @route   DELETE /api/admin/specialties/:id
// @access  Private (Admin)
router.delete('/:id', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const specialty = await Specialty.findById(req.params.id);

    if (!specialty) {
        return res.status(404).json({ success: false, message: 'Specialty not found' });
    }

    // Delete icon file
    if (specialty.iconPublicId) {
        // Delete from Cloudinary
        await deleteFromCloudinary(specialty.iconPublicId);
    } else if (specialty.icon && specialty.icon.startsWith('/uploads/')) {
        // Delete legacy local file
        try {
            await deleteFile(specialty.icon.replace('/uploads/', ''));
        } catch (error) {
            console.error('Failed to delete local icon:', error);
        }
    }

    await specialty.deleteOne();

    res.status(200).json({
        success: true,
        message: 'Specialty deleted successfully',
    });
}));

// @desc    Toggle specialty status
// @route   PATCH /api/admin/specialties/:id/toggle
// @access  Private (Admin)
router.patch('/:id/toggle', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const specialty = await Specialty.findById(req.params.id);

    if (!specialty) {
        return res.status(404).json({ success: false, message: 'Specialty not found' });
    }

    specialty.isActive = !specialty.isActive;
    await specialty.save();

    res.status(200).json({
        success: true,
        data: specialty,
    });
}));

// @desc    Reorder specialties
// @route   PATCH /api/admin/specialties/reorder
// @access  Private (Admin)
router.patch('/reorder', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const { orders } = req.body; // Array of { id, sortOrder }

    if (!orders || !Array.isArray(orders)) {
        return res.status(400).json({
            success: false,
            message: 'Orders array is required.',
        });
    }

    const bulkOps = orders.map((item) => ({
        updateOne: {
            filter: { _id: item.id },
            update: { $set: { sortOrder: item.sortOrder } },
        },
    }));

    await Specialty.bulkWrite(bulkOps);

    res.status(200).json({
        success: true,
        message: 'Specialties reordered successfully.',
    });
}));

// @desc    Update specialty search count (manual override)
// @route   PATCH /api/admin/specialties/:id/search-count
// @access  Private (Admin)
router.patch('/:id/search-count', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const { searchCount } = req.body;

    if (searchCount === undefined || typeof searchCount !== 'number' || searchCount < 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid search count value.',
        });
    }

    const specialty = await Specialty.findByIdAndUpdate(
        req.params.id,
        { $set: { searchCount: Math.floor(searchCount) } },
        { new: true }
    );

    if (!specialty) {
        return res.status(404).json({ success: false, message: 'Specialty not found' });
    }

    res.status(200).json({
        success: true,
        message: 'Specialty search count updated successfully.',
        data: specialty,
    });
}));

// @desc    Get specialty stats (including search counts)
// @route   GET /api/admin/specialties/stats
// @access  Private (Admin)
router.get('/stats', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
    const specialties = await Specialty.find().sort({ searchCount: -1 }).lean();

    const Doctor = require('../../models/Doctor');
    const { APPROVAL_STATUS } = require('../../utils/constants');

    const specialtiesWithStats = await Promise.all(specialties.map(async (specialty) => {
        const count = await Doctor.countDocuments({
            specialization: new RegExp(`^${specialty.name}$`, 'i'),
            status: APPROVAL_STATUS.APPROVED,
            isActive: true
        });
        return {
            ...specialty,
            doctorCount: count,
            searchCount: specialty.searchCount || 0
        };
    }));

    res.status(200).json({
        success: true,
        data: specialtiesWithStats,
    });
}));

module.exports = router;
