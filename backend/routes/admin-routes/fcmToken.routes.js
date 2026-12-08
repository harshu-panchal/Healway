const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const { ROLES } = require('../../utils/constants');
const { saveToken, removeToken, testNotification } = require('../../controllers/fcmTokenController');

// All routes require admin authentication
router.post('/save', protect(ROLES.ADMIN), saveToken);
router.delete('/remove', protect(ROLES.ADMIN), removeToken);
router.post('/test', protect(ROLES.ADMIN), testNotification);

module.exports = router;
