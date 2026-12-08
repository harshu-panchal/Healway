const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/authMiddleware');
const c = require('../../controllers/admin-controllers/adminSubscriptionController');

router.get('/plans', protect('admin'), c.getPlans);
router.post('/plans', protect('admin'), c.createPlan);
router.patch('/plans/:id', protect('admin'), c.updatePlan);
router.delete('/plans/:id', protect('admin'), c.deletePlan);
router.put('/config', protect('admin'), c.updateConfig);
router.post('/activate', protect('admin'), c.activateManually);
router.get('/', protect('admin'), c.getSubscriptions);
router.patch('/:id/cancel', protect('admin'), c.cancelSubscription);

module.exports = router;
