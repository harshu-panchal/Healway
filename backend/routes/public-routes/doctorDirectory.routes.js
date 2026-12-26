const express = require('express');
const { getDirectoryDoctors, addDirectoryDoctor } = require('../../controllers/public-controllers/doctorDirectoryController');
const { sanitizeInput } = require('../../middleware/validationMiddleware');

const router = express.Router();

router.get('/', getDirectoryDoctors);
router.post('/', sanitizeInput, addDirectoryDoctor);

module.exports = router;
