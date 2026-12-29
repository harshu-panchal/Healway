const express = require('express');
const { getDirectoryDoctors, addDirectoryDoctor, getDirectorySpecializations } = require('../../controllers/public-controllers/doctorDirectoryController');
const { protect } = require('../../middleware/authMiddleware');
const { ROLES } = require('../../utils/constants');
const { sanitizeInput } = require('../../middleware/validationMiddleware');
const { uploadImage } = require('../../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getDirectoryDoctors);
router.get('/specializations', getDirectorySpecializations);
router.post('/', protect(ROLES.ADMIN), uploadImage('profileImage'), sanitizeInput, addDirectoryDoctor);

module.exports = router;
