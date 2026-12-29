const express = require('express');
const router = express.Router();
const DirectorySpecialization = require('../../models/DirectorySpecialization');
const { protect } = require('../../middleware/authMiddleware');
const { ROLES } = require('../../utils/constants');
const asyncHandler = require('../../middleware/asyncHandler');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseSymptoms = (value) => {
  if (value === undefined) return [];
  let list = value;
  if (typeof value === 'string') {
    try {
      list = JSON.parse(value);
    } catch {
      list = value.split(',');
    }
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .map((s) => String(s).trim())
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, 50);
};

// @desc    Get all directory specializations
// @route   GET /api/admin/directory-specializations
// @access  Private (Admin)
router.get('/', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
  const items = await DirectorySpecialization.find().sort({ name: 1 }).lean();
  res.status(200).json({
    success: true,
    data: items,
  });
}));

// @desc    Create a directory specialization
// @route   POST /api/admin/directory-specializations
// @access  Private (Admin)
router.post('/', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim();
  const symptoms = parseSymptoms(req.body?.symptoms);

  if (!name) {
    return res.status(400).json({
      success: false,
      message: 'Specialization name is required.',
    });
  }

  const existing = await DirectorySpecialization.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
  }).lean();

  if (existing) {
    return res.status(400).json({
      success: false,
      message: `Directory specialization "${existing.name}" already exists.`,
    });
  }

  const created = await DirectorySpecialization.create({
    name,
    category: 'directory_specialization',
    description,
    symptoms,
  });

  res.status(201).json({
    success: true,
    data: created,
  });
}));

// @desc    Update a directory specialization
// @route   PUT /api/admin/directory-specializations/:id
// @access  Private (Admin)
router.put('/:id', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const item = await DirectorySpecialization.findById(id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Directory specialization not found' });
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : item.name;
  if (!name) {
    return res.status(400).json({ success: false, message: 'Specialization name is required.' });
  }

  const duplicate = await DirectorySpecialization.findOne({
    _id: { $ne: id },
    name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
  }).lean();

  if (duplicate) {
    return res.status(400).json({
      success: false,
      message: `Directory specialization "${duplicate.name}" already exists.`,
    });
  }

  item.name = name;
  if (req.body?.description !== undefined) {
    item.description = String(req.body.description || '').trim();
  }
  if (req.body?.symptoms !== undefined) {
    item.symptoms = parseSymptoms(req.body.symptoms);
  }
  if (req.body?.isActive !== undefined) {
    item.isActive = Boolean(req.body.isActive);
  }

  await item.save();

  res.status(200).json({
    success: true,
    data: item,
  });
}));

// @desc    Delete a directory specialization
// @route   DELETE /api/admin/directory-specializations/:id
// @access  Private (Admin)
router.delete('/:id', protect(ROLES.ADMIN), asyncHandler(async (req, res) => {
  const item = await DirectorySpecialization.findById(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Directory specialization not found' });
  }
  await item.deleteOne();
  res.status(200).json({
    success: true,
    message: 'Directory specialization deleted successfully',
  });
}));

module.exports = router;
