const asyncHandler = require('../../middleware/asyncHandler');
const Doctor = require('../../models/Doctor');
const { isInPersonService } = require('../../utils/inPersonServices');
const Specialty = require('../../models/Specialty');
const City = require('../../models/City');
const State = require('../../models/State');
const { APPROVAL_STATUS } = require('../../utils/constants');
const { isCategoryMappedSpecialty, buildProviderTypeFilter, buildSpecialtyMatchFilter } = require('../../utils/providerCategoryMatch');
const { getReferralBlockReason, hasActiveSubscription } = require('../../utils/referralAccess');
const { isDoctorVisibleToPatients, isDoctorBookableByPatients, getDoctorAccessMode, canViewDoctorFullProfile } = require('../../utils/doctorAccess');

/**
 * Helper: Transform doctor fees for backward compatibility and consistency
 * Ensures fees object is populated correctly from various sources
 */
const transformDoctorFees = (doctor) => {
  if (!doctor) return doctor;
  const doctorObj = typeof doctor.toObject === 'function' ? doctor.toObject() : { ...doctor };

  // Ensure fees structure exists
  if (!doctorObj.fees || typeof doctorObj.fees !== 'object') {
    doctorObj.fees = {};
  }

  const modes = ['inPerson', 'videoCall', 'voiceCall', 'homeVisit'];
  
  modes.forEach(mode => {
    const existingMode = doctorObj.fees[mode] || {};
    
    // Fallback values for inPerson from top-level fields
    let original = existingMode.original;
    let discount = existingMode.discount;
    let final = existingMode.final;

    if (mode === 'inPerson') {
      original = original ?? doctorObj.original_fees ?? 0;
      discount = discount ?? doctorObj.discount_amount ?? 0;
      const calculatedFinal = Math.max(0, (original || 0) - (discount || 0));
      final = (final > 0) ? final : ((doctorObj.consultationFee > 0) ? doctorObj.consultationFee : calculatedFinal);
    } else {
      original = original ?? 0;
      discount = discount ?? 0;
      final = final ?? Math.max(0, (original || 0) - (discount || 0));
    }

    doctorObj.fees[mode] = {
      original,
      discount,
      final,
      selectedDays: Array.isArray(existingMode.selectedDays) ? existingMode.selectedDays : [],
      confirmSlotPercentage: existingMode.confirmSlotPercentage ?? 0,
      confirmSlotAmount: existingMode.confirmSlotAmount ?? 0,
      codEnabled: existingMode.codEnabled ?? false
    };

    // Sync top-level fields for inPerson backward compatibility
    if (mode === 'inPerson') {
      doctorObj.original_fees = original;
      doctorObj.discount_amount = discount;
      doctorObj.consultationFee = final;
    }
  });

  // Ensure consultationModes is an array
  if (!Array.isArray(doctorObj.consultationModes)) {
    doctorObj.consultationModes = doctorObj.consultationModes
      ? (typeof doctorObj.consultationModes === 'string' ? [doctorObj.consultationModes] : [])
      : ['in_person'];
  } else {
    doctorObj.consultationModes = Array.from(new Set(doctorObj.consultationModes));
  }

  if (Array.isArray(doctorObj.services)) {
    doctorObj.services = doctorObj.services.filter(isInPersonService);
  }

  // Ensure experienceYears is a number
  doctorObj.experienceYears = doctorObj.experienceYears ?? 0;

  return doctorObj;
};

// Helper functions
const buildPagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 10000);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const buildSearchFilter = (search, fields = []) => {
  if (!search || !search.trim() || !fields.length) return {};
  const normalized = search.trim();
  const tokens = normalized
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .slice(0, 6);

  if (!tokens.length) return {};

  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    $and: tokens.map((token) => {
      const regex = new RegExp(escapeRegex(token), 'i');
      return { $or: fields.map((field) => ({ [field]: regex })) };
    }),
  };
};

// The query must select providerType, status, isActive, accessMode and subscription
const withReferState = (doctor) => ({ ...transformDoctorFees(doctor), canRefer: !getReferralBlockReason(doctor) });

// GET /api/patients/doctors
exports.getDoctors = asyncHandler(async (req, res) => {
  const { search, specialty, city, state, providerType, symptom } = req.query;
  const { page, limit, skip } = buildPagination(req);

  const filter = { status: APPROVAL_STATUS.APPROVED, isActive: true };
  const andConditions = [];
  const trimmedSpecialty = specialty && specialty !== 'undefined' ? specialty.trim() : '';

  // Provider type category (consultants without the field are consultant doctors).
  // Skip restricting to consultant_doctor when filtering by a category-mapped specialty (e.g. Laboratories).
  if (providerType && providerType !== 'undefined') {
    if (!(providerType === 'consultant_doctor' && isCategoryMappedSpecialty(trimmedSpecialty))) {
      const typeFilter = buildProviderTypeFilter(providerType);
      if (Object.keys(typeFilter).length) andConditions.push(typeFilter);
    }
  }

  if (trimmedSpecialty) {
    const escaped = trimmedSpecialty.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchedSpecialty = await Specialty.findOne({
      name: new RegExp(`^${escaped}$`, 'i'),
      isActive: true,
    }).select('_id').lean();
    andConditions.push(buildSpecialtyMatchFilter(trimmedSpecialty, { specialtyId: matchedSpecialty?._id || null }));
    if (page === 1 && matchedSpecialty) {
      await Specialty.updateOne(
        { _id: matchedSpecialty._id },
        { $inc: { searchCount: 1 } }
      ).catch(() => {});
    }
  }

  // Symptom subcategory: doctors whose specialization lists this symptom
  if (symptom && symptom !== 'undefined' && symptom.trim()) {
    const wantedSymptom = symptom.trim().toLowerCase();
    const wantedSpecialty = specialty && specialty !== 'undefined' ? specialty.trim().toLowerCase() : '';
    const activeSpecialties = await Specialty.find({ isActive: true }).select('name symptoms').lean();
    const matched = activeSpecialties.filter(
      (sp) =>
        (!wantedSpecialty || sp.name.toLowerCase() === wantedSpecialty) &&
        (sp.symptoms || []).some((s) => s.toLowerCase() === wantedSymptom)
    );
    filter.specialization = { $in: matched.map((m) => m.name) };
  }

  if (city) filter['clinicDetails.address.city'] = new RegExp(city.trim(), 'i');
  if (state) filter['clinicDetails.address.state'] = new RegExp(state.trim(), 'i');

  // Only build search filter if search is provided and not "undefined"
  const searchFilter = (search && search !== 'undefined' && search.trim())
    ? buildSearchFilter(search, [
      'firstName',
      'lastName',
      'specialization',
      'services',
      'clinicDetails.name',
      'clinicDetails.address.line1',
      'clinicDetails.address.line2',
      'clinicDetails.address.city',
      'clinicDetails.address.state',
    ])
    : {};

  const finalFilter = {
    ...filter,
    ...(andConditions.length || Object.keys(searchFilter).length
      ? { $and: [...andConditions, ...(Object.keys(searchFilter).length ? [searchFilter] : [])] }
      : {}),
  };

  // Generate a unique cache key based on query parameters
  const cacheKey = `doctors:list:${JSON.stringify({
    specialty: specialty || 'all',
    search: search || 'none',
    city: city || 'all',
    state: state || 'all',
    page,
    limit
  })}`;

  const [doctors, total] = await Promise.all([
    Doctor.find(finalFilter)
      // status, isActive, accessMode and subscription are all needed by getReferralBlockReason
      .select('firstName lastName providerType status isActive subscription specialization qualification education languages services profileImage consultationFee original_fees discount_amount fees clinicDetails bio experienceYears consultationModes sortOrder accessMode')
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(finalFilter),
  ]);

  const response = {
    success: true,
    data: {
      items: doctors.map((d) => ({
        ...withReferState(d),
        providerType: d.providerType || 'consultant_doctor',
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  };

  // Set cache-control headers to prevent caching issues
  res.set({
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });

  return res.status(200).json(response);
});

// GET /api/patients/doctors/suggestions?q=<query>
exports.getDoctorSearchSuggestions = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) {
    return res.status(200).json({
      success: true,
      data: { suggestions: [] },
    });
  }

  const searchFilter = buildSearchFilter(q, [
    'firstName',
    'lastName',
    'specialization',
    'services',
    'clinicDetails.name',
  ]);

  const doctors = await Doctor.find({
    status: APPROVAL_STATUS.APPROVED,
    isActive: true,
    ...(Object.keys(searchFilter).length ? searchFilter : {}),
  })
    .select('firstName lastName specialization services clinicDetails sortOrder accessMode')
    .sort({ sortOrder: 1, createdAt: -1 })
    .limit(20)
    .lean();

  const lowerQ = q.toLowerCase();
  const tokens = lowerQ.split(/\s+/).filter(Boolean);
  const rankText = (text) => {
    const value = String(text || '').toLowerCase();
    if (!value) return -1;
    if (value.startsWith(lowerQ)) return 4;
    if (value.includes(lowerQ)) return 3;
    if (tokens.length && tokens.every((token) => value.includes(token))) return 2;
    if (tokens.length && tokens.some((token) => value.includes(token))) return 1;
    return -1;
  };

  const doctorSuggestions = [];
  const specializationMap = new Map();
  const serviceMap = new Map();
  const hospitalMap = new Map();

  doctors.forEach((doctor) => {
    const name = `Dr. ${doctor.firstName || ''} ${doctor.lastName || ''}`.replace(/\s+/g, ' ').trim();
    const nameRank = rankText(name);
    if (nameRank > 0) {
      doctorSuggestions.push({
        type: 'doctor',
        label: name,
        value: `${doctor.firstName || ''} ${doctor.lastName || ''}`.trim(),
        score: nameRank,
      });
    }

    const specialization = String(doctor.specialization || '').trim();
    const specializationRank = rankText(specialization);
    if (specialization && specializationRank > 0 && !specializationMap.has(specialization.toLowerCase())) {
      specializationMap.set(specialization.toLowerCase(), {
        type: 'specialization',
        label: specialization,
        value: specialization,
        score: specializationRank,
      });
    }

    if (Array.isArray(doctor.services)) {
      doctor.services.forEach((service) => {
        const serviceName = String(service || '').trim();
        const serviceRank = rankText(serviceName);
        if (!serviceName || serviceRank <= 0 || !isInPersonService(serviceName)) return;
        const key = serviceName.toLowerCase();
        if (!serviceMap.has(key)) {
          serviceMap.set(key, {
            type: 'service',
            label: serviceName,
            value: serviceName,
            score: serviceRank,
          });
        }
      });
    }

    const hospitalName = String(doctor.clinicDetails?.name || '').trim();
    const hospitalRank = rankText(hospitalName);
    if (hospitalName && hospitalRank > 0 && !hospitalMap.has(hospitalName.toLowerCase())) {
      hospitalMap.set(hospitalName.toLowerCase(), {
        type: 'hospital',
        label: hospitalName,
        value: hospitalName,
        score: hospitalRank,
      });
    }
  });

  const suggestions = [
    ...doctorSuggestions,
    ...specializationMap.values(),
    ...serviceMap.values(),
    ...hospitalMap.values(),
  ]
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .slice(0, 10)
    .map(({ score, ...rest }) => rest);

  return res.status(200).json({
    success: true,
    data: { suggestions },
  });
});

// GET /api/patients/doctors/featured
exports.getFeaturedDoctors = asyncHandler(async (req, res) => {
  const doctorsList = await Doctor.find({
    status: APPROVAL_STATUS.APPROVED,
    isActive: true,
    isFeatured: true,
  })
    .select('firstName lastName specialization profileImage consultationFee original_fees discount_amount fees clinicDetails bio experienceYears consultationModes isFeatured featuredOrder sortOrder updatedAt accessMode providerType status isActive subscription')
    .lean();

  const sortedDoctors = [...doctorsList]
    .sort((a, b) => {
      const orderA = a.featuredOrder > 0 ? a.featuredOrder : Number.MAX_SAFE_INTEGER;
      const orderB = b.featuredOrder > 0 ? b.featuredOrder : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      const sortA = a.sortOrder ?? 0;
      const sortB = b.sortOrder ?? 0;
      if (sortA !== sortB) return sortA - sortB;
      return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    })
    .slice(0, 10)
    .map(withReferState);

  return res.status(200).json({
    success: true,
    data: sortedDoctors,
  });
});

// GET /api/patients/doctors/:id
exports.getDoctorById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const doctor = await Doctor.findById(id)
    .select('-password -otp -otpExpires')
    .lean(); // Use lean() for better performance

  if (!doctor || !isDoctorVisibleToPatients(doctor)) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found',
    });
  }

  if (!canViewDoctorFullProfile(doctor)) {
    return res.status(403).json({
      success: false,
      message: 'Full profile is not available for this provider.',
    });
  }

  // Increment real profile view count
  await Doctor.updateOne({ _id: doctor._id }, { $inc: { viewCount: 1 } });
  doctor.viewCount = (doctor.viewCount || 0) + 1;

  // Get specialization search count
  let specializationSearchCount = 0;
  if (doctor.specialization) {
    const specialty = await Specialty.findOne({
      name: new RegExp(`^${doctor.specialization}$`, 'i')
    }).select('searchCount').lean();
    if (specialty) {
      specializationSearchCount = specialty.searchCount || 0;
    }
  }

  return res.status(200).json({
    success: true,
    data: {
      doctor: {
        ...transformDoctorFees(doctor),
        providerType: doctor.providerType || 'consultant_doctor',
        canRefer: !getReferralBlockReason(doctor),
        referBlockReason: getReferralBlockReason(doctor),
        hasActiveSubscription: hasActiveSubscription(doctor),
        specializationSearchCount
      },
    },
  });
});

// GET /api/patients/specialties
exports.getSpecialties = asyncHandler(async (req, res) => {
  const specialties = await Specialty.find({ isActive: true })
    .select('name description icon symptoms doctorCount sortOrder searchCount')
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  // Dynamically calculate doctorCount for each specialty to ensure accuracy
  const specialtiesWithCounts = await Promise.all(specialties.map(async (specialty) => {
    const count = await Doctor.countDocuments({
      ...buildSpecialtyMatchFilter(specialty.name, { exact: true, specialtyId: specialty._id }),
      status: APPROVAL_STATUS.APPROVED,
      isActive: true
    });

    return {
      ...specialty,
      doctorCount: count,
      searchCount: specialty.searchCount || 0,
    };
  }));

  return res.status(200).json({
    success: true,
    data: specialtiesWithCounts,
  });
});

// GET /api/patients/specialties/:id/doctors
exports.getSpecialtyDoctors = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page, limit, skip } = buildPagination(req);

  const specialty = await Specialty.findById(id).select('name').lean();
  if (!specialty) {
    return res.status(404).json({
      success: false,
      message: 'Specialty not found',
    });
  }

  if (page === 1) {
    Specialty.updateOne({ _id: specialty._id }, { $inc: { searchCount: 1 } }).catch(() => {});
  }

  const specialtyFilter = {
    ...buildSpecialtyMatchFilter(specialty.name, { specialtyId: specialty._id }),
    status: APPROVAL_STATUS.APPROVED,
    isActive: true,
  };

  const [doctors, total] = await Promise.all([
    Doctor.find(specialtyFilter)
      .select('firstName lastName specialization profileImage consultationFee original_fees discount_amount fees clinicDetails experienceYears experience sortOrder accessMode providerType status isActive subscription')
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(specialtyFilter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: doctors.map(withReferState),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

// GET /api/patients/locations
exports.getLocations = asyncHandler(async (req, res) => {
  const [cities, states] = await Promise.all([
    City.find({ isActive: true }).select('name').sort({ name: 1 }).lean(),
    State.find({ isActive: true }).select('name').sort({ name: 1 }).lean(),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      cities: cities.map((city) => city.name).filter(Boolean),
      states: states.map((state) => state.name).filter(Boolean),
    },
  });
});
