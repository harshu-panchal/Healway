const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const { getOverview, createCheckout, verifyCheckout } = require('../../controllers/doctor-controllers/doctorSubscriptionController');

router.get('/', protect('doctor'), getOverview);
router.post('/checkout', protect('doctor'), createCheckout);
router.post('/verify', protect('doctor'), verifyCheckout);

module.exports = router;
