const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const {
  getDoctors,
  getDoctorSearchSuggestions,
  getDoctorById,
  getFeaturedDoctors,
  getSpecialties,
  getSpecialtyDoctors,
  getLocations,
} = require('../../controllers/patient-controllers/patientDoctorController');

const { getFollowStatus, toggleFollow } = require('../../controllers/patient-controllers/patientFollowController');

// Public routes (no auth required for discovery)
// IMPORTANT: Specific routes must come BEFORE parameterized routes

// Specialty routes
router.get('/specialties', getSpecialties);
router.get('/specialties/:id/doctors', getSpecialtyDoctors);

// Location routes
router.get('/locations', getLocations);

// Featured doctors
router.get('/featured', getFeaturedDoctors);
router.get('/suggestions', getDoctorSearchSuggestions);

// Parameterized routes (must come after specific routes)
router.get('/:id/follow', protect('patient'), getFollowStatus);
router.post('/:id/follow', protect('patient'), toggleFollow);
router.get('/:id', getDoctorById);
router.get('/', getDoctors);

module.exports = router;

