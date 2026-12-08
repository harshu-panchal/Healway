const express = require('express');
const router = express.Router();
const { getFooterSettings, getBranding } = require('../../controllers/public-controllers/publicSettingsController');

router.get('/footer', getFooterSettings);
router.get('/branding', getBranding);

module.exports = router;
