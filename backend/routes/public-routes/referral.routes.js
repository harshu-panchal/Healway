const express = require('express');
const router = express.Router();
const { validateReferralCode } = require('../../controllers/public-controllers/publicReferralController');

router.get('/:code', validateReferralCode);

module.exports = router;
