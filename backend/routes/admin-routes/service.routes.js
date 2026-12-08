const express = require('express');
const router = express.Router();
const Service = require('../../models/Service');
const { isInPersonService } = require('../../utils/inPersonServices');
const { protect } = require('../../middleware/authMiddleware');
const asyncHandler = require('../../middleware/asyncHandler');

// @desc    Get all services
// @route   GET /api/admin/services
// @access  Private (Admin)
router.get('/', protect('admin'), asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.specialty) {
        filter.specialty = req.query.specialty;
    }
    const services = await Service.find(filter).populate('specialty', 'name').sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        data: services.filter((service) => isInPersonService(service.name)),
    });
}));

// @desc    Create a new service
// @route   POST /api/admin/services
// @access  Private (Admin)
router.post('/', protect('admin'), asyncHandler(async (req, res) => {
    const { name, description, specialty } = req.body;
    if (name && !isInPersonService(name)) {
        return res.status(400).json({ success: false, message: 'Only in-person services can be added' });
    }

    const service = await Service.create({
        name,
        description,
        specialty: specialty || null,
    });
    await service.populate('specialty', 'name');

    res.status(201).json({
        success: true,
        data: service,
    });
}));

// @desc    Update a service
// @route   PUT /api/admin/services/:id
// @access  Private (Admin)
router.put('/:id', protect('admin'), asyncHandler(async (req, res) => {
    const { name, description, specialty, isActive } = req.body;
    if (name && !isInPersonService(name)) {
        return res.status(400).json({ success: false, message: 'Only in-person services can be added' });
    }
    let service = await Service.findById(req.params.id);

    if (!service) {
        return res.status(404).json({ success: false, message: 'Service not found' });
    }

    const update = { name, description, isActive };
    if (specialty !== undefined) {
        update.specialty = specialty || null;
    }

    service = await Service.findByIdAndUpdate(
        req.params.id,
        update,
        { new: true, runValidators: true }
    ).populate('specialty', 'name');

    res.status(200).json({
        success: true,
        data: service,
    });
}));

// @desc    Delete a service
// @route   DELETE /api/admin/services/:id
// @access  Private (Admin)
router.delete('/:id', protect('admin'), asyncHandler(async (req, res) => {
    const service = await Service.findById(req.params.id);

    if (!service) {
        return res.status(404).json({ success: false, message: 'Service not found' });
    }

    await service.deleteOne();

    res.status(200).json({
        success: true,
        message: 'Service deleted successfully',
    });
}));

// @desc    Toggle service status
// @route   PATCH /api/admin/services/:id/toggle
// @access  Private (Admin)
router.patch('/:id/toggle', protect('admin'), asyncHandler(async (req, res) => {
    const service = await Service.findById(req.params.id);

    if (!service) {
        return res.status(404).json({ success: false, message: 'Service not found' });
    }

    service.isActive = !service.isActive;
    await service.save();

    res.status(200).json({
        success: true,
        data: service,
    });
}));

module.exports = router;
