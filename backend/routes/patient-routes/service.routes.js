const express = require('express');
const router = express.Router();
const Service = require('../../models/Service');
const { isInPersonService } = require('../../utils/inPersonServices');
const asyncHandler = require('../../middleware/asyncHandler');

// GET /api/services (Public route)
router.get('/', asyncHandler(async (req, res) => {
    const filter = { isActive: true };
    if (req.query.specialty) {
        filter.specialty = req.query.specialty;
    }
    const services = await Service.find(filter)
        .select('name description specialty')
        .populate('specialty', 'name')
        .sort({ name: 1 });

    return res.status(200).json({
        success: true,
        data: services.filter((service) => isInPersonService(service.name)),
    });
}));

module.exports = router;
