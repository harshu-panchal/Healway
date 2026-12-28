const express = require('express');
const { getDirectoryDoctors, addDirectoryDoctor } = require('../../controllers/public-controllers/doctorDirectoryController');
const { protect } = require('../../middleware/authMiddleware');
const { ROLES } = require('../../utils/constants');
const { sanitizeInput } = require('../../middleware/validationMiddleware');

const router = express.Router();

router.get('/', getDirectoryDoctors);
router.post('/', protect(ROLES.ADMIN), sanitizeInput, addDirectoryDoctor);

module.exports = router;
