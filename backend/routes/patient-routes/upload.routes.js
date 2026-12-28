const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const { uploadImage, uploadAudio, uploadMultiple } = require('../../middleware/uploadMiddleware');
const { uploadProfileImage, uploadFile } = require('../../services/fileUploadService');
const asyncHandler = require('../../middleware/asyncHandler');

// Upload profile image
router.post('/profile-image', protect('patient'), uploadImage('image'), asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No image file uploaded',
    });
  }

  try {
    const result = await uploadProfileImage(req.file, req.user._id, 'patient');

    return res.status(200).json({
      success: true,
      message: 'Profile image uploaded successfully',
      data: {
        url: result.url,
        publicId: result.publicId,
        format: result.format,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload profile image',
    });
  }
}));

// Upload an optional voice note for a referral
router.post('/voice-note', protect('patient'), uploadAudio('audio'), asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No audio file uploaded' });
  }
  try {
    const result = await uploadFile(req.file, 'refnex/voice-notes', 'voice');
    return res.status(200).json({ success: true, data: { url: result.url, publicId: result.publicId } });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to upload voice note' });
  }
}));

// Upload optional photos for a referral (up to 5 images)
router.post('/referral-photos', protect('patient'), uploadMultiple('images', 5), asyncHandler(async (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    return res.status(400).json({ success: false, message: 'No image files uploaded' });
  }
  const invalid = files.find((f) => !String(f.mimetype || '').startsWith('image/'));
  if (invalid) {
    return res.status(400).json({ success: false, message: 'Only image files are allowed.' });
  }
  try {
    const results = await Promise.all(
      files.map((file) => uploadFile(file, 'refnex/referral-photos', 'referral'))
    );
    return res.status(200).json({
      success: true,
      data: { urls: results.map((r) => r.url) },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to upload referral photos' });
  }
}));

module.exports = router;


