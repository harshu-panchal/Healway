const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const {
  getReferrals,
  getReferralById,
  updateReferralStatus,
} = require('../../controllers/doctor-controllers/doctorReferralController');

router.get('/', protect('doctor'), getReferrals);
router.get('/:id', protect('doctor'), getReferralById);
router.patch('/:id/status', protect('doctor'), updateReferralStatus);

module.exports = router;
