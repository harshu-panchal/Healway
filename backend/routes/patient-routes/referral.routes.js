const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const {
  createReferral,
  getReferrals,
  getReferralById,
  cancelReferral,
  updateReferral,
} = require('../../controllers/patient-controllers/patientReferralController');

router.post('/', protect('patient'), createReferral);
router.get('/', protect('patient'), getReferrals);
router.get('/:id', protect('patient'), getReferralById);
router.patch('/:id', protect('patient'), updateReferral);
router.patch('/:id/cancel', protect('patient'), cancelReferral);

module.exports = router;
