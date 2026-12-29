const State = require('../../models/State');
const City = require('../../models/City');
const Doctor = require('../../models/Doctor');
const asyncHandler = require('../../middleware/asyncHandler');
const { INDIA_STATES_AND_CITIES } = require('../../utils/indiaLocations');

let indiaSeedPromise = null;

const ensureIndiaLocationsSeeded = async () => {
  if (!indiaSeedPromise) {
    indiaSeedPromise = (async () => {
      const existingStates = await State.find({}).select('_id name').lean();
      const stateMap = new Map(existingStates.map((s) => [s.name.trim().toLowerCase(), s]));

      const missingStateDocs = Object.keys(INDIA_STATES_AND_CITIES)
        .filter((name) => !stateMap.has(name.toLowerCase()))
        .map((name) => ({ name, isActive: true }));

      if (missingStateDocs.length > 0) {
        const insertedStates = await State.insertMany(missingStateDocs, { ordered: false }).catch(() => []);
        for (const s of insertedStates) {
          stateMap.set(s.name.trim().toLowerCase(), s);
        }
        // Re-fetch in case of concurrent insert
        const refreshed = await State.find({}).select('_id name').lean();
        for (const s of refreshed) {
          stateMap.set(s.name.trim().toLowerCase(), s);
        }
      }

      const existingCities = await City.find({}).select('name stateId').lean();
      const existingCityKeys = new Set(
        existingCities.map((c) => `${String(c.stateId)}:${c.name.trim().toLowerCase()}`)
      );

      const missingCityDocs = [];
      for (const [stateName, cityNames] of Object.entries(INDIA_STATES_AND_CITIES)) {
        const stateDoc = stateMap.get(stateName.toLowerCase());
        if (!stateDoc) continue;
        for (const cityName of cityNames) {
          const key = `${String(stateDoc._id)}:${cityName.toLowerCase()}`;
          if (!existingCityKeys.has(key)) {
            existingCityKeys.add(key);
            missingCityDocs.push({ name: cityName, stateId: stateDoc._id, isActive: true });
          }
        }
      }

      if (missingCityDocs.length > 0) {
        await City.insertMany(missingCityDocs, { ordered: false }).catch(() => {});
      }
    })().catch((err) => {
      indiaSeedPromise = null;
      console.error('Error seeding India locations:', err);
    });
  }
  await indiaSeedPromise;
};

// @desc    Add a new state
// @route   POST /api/admin/locations/state
// @access  Private (Admin)
exports.addState = asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'State name is required.' });
  }

  const existingState = await State.findOne({ name: new RegExp(`^${name.trim()}$`, 'i') });
  if (existingState) {
    return res.status(400).json({ success: false, message: 'State already exists.' });
  }

  const state = await State.create({ name: name.trim() });

  res.status(201).json({
    success: true,
    message: 'State added successfully.',
    data: state,
  });
});

// @desc    Get all states
// @route   GET /api/admin/locations/state
// @access  Public (for signup) / Private (for admin)
exports.getStates = asyncHandler(async (req, res) => {
  await ensureIndiaLocationsSeeded();
  const states = await State.find({ isActive: true }).sort({ name: 1 }).lean();

  res.status(200).json({
    success: true,
    data: states,
  });
});

// @desc    Get all active cities across all states
// @route   GET /api/location/cities
// @access  Public
exports.getAllCities = asyncHandler(async (req, res) => {
  await ensureIndiaLocationsSeeded();
  const cities = await City.find({ isActive: true }).select('name stateId').sort({ name: 1 }).lean();

  res.status(200).json({
    success: true,
    data: cities,
  });
});

// @desc    Add a new city
// @route   POST /api/admin/locations/city
// @access  Private (Admin)
exports.addCity = asyncHandler(async (req, res) => {
  const { name, stateId } = req.body;

  if (!name || !name.trim() || !stateId) {
    return res.status(400).json({ success: false, message: 'City name and state reference are required.' });
  }

  const state = await State.findById(stateId);
  if (!state) {
    return res.status(404).json({ success: false, message: 'Selected state not found.' });
  }

  const existingCity = await City.findOne({
    name: new RegExp(`^${name.trim()}$`, 'i'),
    stateId: stateId,
  });

  if (existingCity) {
    return res.status(400).json({ success: false, message: 'City already exists in this state.' });
  }

  const city = await City.create({
    name: name.trim(),
    stateId: stateId
  });

  res.status(201).json({
    success: true,
    message: 'City added successfully.',
    data: city,
  });
});

// @desc    Get cities by state
// @route   GET /api/admin/locations/city/:stateId
// @access  Public (for signup) / Private (for admin)
exports.getCitiesByState = asyncHandler(async (req, res) => {
  const { stateId } = req.params;

  if (!stateId) {
    return res.status(400).json({ success: false, message: 'State ID is required.' });
  }

  const cities = await City.find({ stateId, isActive: true }).sort({ name: 1 });

  res.status(200).json({
    success: true,
    data: cities,
  });
});

// @desc    Delete a state
// @route   DELETE /api/location/state/:id
// @access  Private (Admin)
exports.deleteState = asyncHandler(async (req, res) => {
  const state = await State.findById(req.params.id);

  if (!state) {
    return res.status(404).json({ success: false, message: 'State not found.' });
  }

  // Delete all cities associated with this state
  await City.deleteMany({ stateId: state._id });

  // Delete the state
  await state.deleteOne();

  res.status(200).json({
    success: true,
    message: 'State and its associated cities deleted successfully.',
  });
});

// @desc    Delete a city
// @route   DELETE /api/location/city/:id
// @access  Private (Admin)
exports.deleteCity = asyncHandler(async (req, res) => {
  const city = await City.findById(req.params.id);

  if (!city) {
    return res.status(404).json({ success: false, message: 'City not found.' });
  }

  await city.deleteOne();

  res.status(200).json({
    success: true,
    message: 'City deleted successfully.',
  });
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactly = (value) => new RegExp(`^${escapeRegex(value)}$`, 'i');

// @desc    Rename a state
// @route   PATCH /api/location/state/:id
// @access  Private (Admin)
exports.updateState = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'State name is required.' });

  const state = await State.findById(req.params.id);
  if (!state) return res.status(404).json({ success: false, message: 'State not found.' });
  if (await State.exists({ _id: { $ne: state._id }, name: exactly(name) })) {
    return res.status(400).json({ success: false, message: 'State already exists.' });
  }

  const oldName = state.name;
  state.name = name;
  await state.save();
  // Profiles store the name as text, so carry the new spelling over
  await Doctor.updateMany({ 'clinicDetails.address.state': oldName }, { $set: { 'clinicDetails.address.state': name } });

  res.status(200).json({ success: true, message: 'State updated successfully.', data: state });
});

// @desc    Rename a city
// @route   PATCH /api/location/city/:id
// @access  Private (Admin)
exports.updateCity = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'City name is required.' });

  const city = await City.findById(req.params.id).populate('stateId', 'name');
  if (!city) return res.status(404).json({ success: false, message: 'City not found.' });
  if (await City.exists({ _id: { $ne: city._id }, stateId: city.stateId?._id, name: exactly(name) })) {
    return res.status(400).json({ success: false, message: 'City already exists in this state.' });
  }

  const oldName = city.name;
  const stateName = city.stateId?.name;
  city.name = name;
  await city.save();
  if (stateName) {
    await Doctor.updateMany(
      { 'clinicDetails.address.state': stateName, 'clinicDetails.address.city': oldName },
      { $set: { 'clinicDetails.address.city': name } }
    );
  }

  res.status(200).json({ success: true, message: 'City updated successfully.' });
});
