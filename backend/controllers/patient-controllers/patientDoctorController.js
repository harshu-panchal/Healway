const asyncHandler = require('../../middleware/asyncHandler');
const Doctor = require('../../models/Doctor');
const Appointment = require('../../models/Appointment');
const Specialty = require('../../models/Specialty');
const City = require('../../models/City');
const State = require('../../models/State');
const Follow = require('../../models/Follow');
const ProfileView = require('../../models/ProfileView');
const { APPROVAL_STATUS } = require('../../utils/constants');
const { getReferralBlockReason } = require('../../utils/referralAccess');
const { isDoctorVisibleToPatients, isDoctorBookableByPatients, getDoctorAccessMode } = require('../../utils/doctorAccess');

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

  // Ensure experienceYears is a number
  doctorObj.experienceYears = doctorObj.experienceYears ?? 0;

  return doctorObj;
};

/**
 * Helper: Normalize consultation mode to standard format
 */
const normalizeConsultationMode = (mode) => {
  if (!mode) return 'IN_PERSON';
  const normalized = mode.toUpperCase();
  if (normalized === 'VIDEO_CALL' || normalized === 'VIDEO') return 'VIDEO';
  if (normalized === 'VOICE_CALL' || normalized === 'CALL') return 'CALL';
  if (normalized === 'HOME_VISIT' || normalized === 'HOME') return 'HOME_VISIT';
  if (normalized === 'IN_PERSON') return 'IN_PERSON';
  // Backward compatibility
  if (normalized === 'INPERSON') return 'IN_PERSON';
  return normalized;
};

/**
 * Helper: Check if consultation type requires token (CALL or VIDEO)
 */
const requiresToken = (consultationMode) => {
  const mode = normalizeConsultationMode(consultationMode);
  return mode === 'CALL' || mode === 'VIDEO';
};

/**
 * Helper: Get session slots for a given date and consultation mode
 * Returns array of { startTime, endTime, isFree }
 */
const getSessionSlots = (doctor, appointmentDate, consultationMode) => {
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[appointmentDate.getDay()];
  const mode = normalizeConsultationMode(consultationMode);
  const dayNameLower = dayName.toLowerCase();

  // New Logic: availabilitySlots with day-wise arrays
  if (doctor.availabilitySlots) {
    // 1. Check mode-specific availability days
    let modeSpecificDays = [];
    let modeArray = [];
    if (mode === 'IN_PERSON') {
      modeSpecificDays = doctor.availabilitySlots.inPersonSelectedDays || [];
      modeArray = doctor.availabilitySlots.inPerson || [];
    } else if (mode === 'VIDEO') {
      modeSpecificDays = doctor.availabilitySlots.videoCallSelectedDays || [];
      modeArray = doctor.availabilitySlots.videoCall || [];
    } else if (mode === 'CALL') {
      modeSpecificDays = doctor.availabilitySlots.voiceCallSelectedDays || [];
      modeArray = doctor.availabilitySlots.voiceCall || [];
    }

    let dayIncluded = Array.isArray(modeSpecificDays) &&
      modeSpecificDays.length > 0 &&
      modeSpecificDays.some(day => day && day.toLowerCase() === dayNameLower);

    // 2. Check if day exists in the slots array itself (Robust fallback)
    if (!dayIncluded && Array.isArray(modeArray)) {
      dayIncluded = modeArray.some(d => d.day && d.day.toLowerCase() === dayNameLower && Array.isArray(d.slots) && d.slots.length > 0);
    }

    // 3. Check global selectedDays (LEGACY/GLOBAL)
    if (!dayIncluded) {
      const sessionTimingDays = doctor.availabilitySlots.selectedDays || [];
      dayIncluded = Array.isArray(sessionTimingDays) &&
        sessionTimingDays.length > 0 &&
        sessionTimingDays.some(day => day && day.toLowerCase() === dayNameLower);
    }

    // 4. FALLBACK: Check mode-specific fees for selected days
    if (!dayIncluded && doctor.fees) {
      let modeFeeBlock = null;
      if (mode === 'IN_PERSON') modeFeeBlock = doctor.fees.inPerson;
      if (mode === 'VIDEO') modeFeeBlock = doctor.fees.videoCall;
      if (mode === 'CALL') modeFeeBlock = doctor.fees.voiceCall;

      if (modeFeeBlock && Array.isArray(modeFeeBlock.selectedDays)) {
        dayIncluded = modeFeeBlock.selectedDays.some(day => day && day.toLowerCase() === dayNameLower);
      }
    }

    if (dayIncluded) {
      let slots = [];
      
      // Retrieval logic based on mode
      if (mode === 'IN_PERSON' && Array.isArray(doctor.availabilitySlots.inPerson)) {
        if (doctor.availabilitySlots.inPerson.length > 0 && doctor.availabilitySlots.inPerson[0].day) {
          const dayConfig = doctor.availabilitySlots.inPerson.find(d => d.day && d.day.toLowerCase() === dayNameLower);
          slots = dayConfig ? (dayConfig.slots || []) : [];
        } else {
          slots = doctor.availabilitySlots.inPerson;
        }
      } else if (mode === 'VIDEO' && Array.isArray(doctor.availabilitySlots.videoCall)) {
        if (doctor.availabilitySlots.videoCall.length > 0 && doctor.availabilitySlots.videoCall[0].day) {
          const dayConfig = doctor.availabilitySlots.videoCall.find(d => d.day && d.day.toLowerCase() === dayNameLower);
          slots = dayConfig ? (dayConfig.slots || []) : [];
        } else {
          slots = doctor.availabilitySlots.videoCall;
        }
      } else if (mode === 'CALL' && Array.isArray(doctor.availabilitySlots.voiceCall)) {
        if (doctor.availabilitySlots.voiceCall.length > 0 && doctor.availabilitySlots.voiceCall[0].day) {
          const dayConfig = doctor.availabilitySlots.voiceCall.find(d => d.day && d.day.toLowerCase() === dayNameLower);
          slots = dayConfig ? (dayConfig.slots || []) : [];
        } else {
          slots = doctor.availabilitySlots.voiceCall;
        }
      } else if ((mode === 'VIDEO' || mode === 'CALL') && doctor.availabilitySlots.callVideo && !Array.isArray(doctor.availabilitySlots.videoCall) && !Array.isArray(doctor.availabilitySlots.voiceCall)) {
        if (doctor.availabilitySlots.callVideo.startTime) {
          return [{
            startTime: doctor.availabilitySlots.callVideo.startTime,
            endTime: doctor.availabilitySlots.callVideo.endTime,
            isFree: false
          }];
        }
      }

      // Filter out incomplete slots
      return slots.filter(s => s.startTime && s.endTime).map(s => ({
        startTime: s.startTime,
        endTime: s.endTime,
        isFree: s.isFree || false
      }));
    }
  }

  // Fallback to old availability array
  if (doctor.availability && Array.isArray(doctor.availability)) {
    const dayAvailability = doctor.availability.find(avail => avail.day === dayName);
    if (dayAvailability) {
      let slot;
      if (mode === 'CALL' || mode === 'VIDEO') {
        slot = dayAvailability.slots?.find(s => 
          s.consultationType === 'call_video' || 
          s.consultationType === 'video_call' || 
          s.consultationType === 'voice_call'
        );
      } else if (mode === 'IN_PERSON') {
        slot = dayAvailability.slots?.find(s => s.consultationType === 'in_person');
      }

      if (slot && slot.startTime) {
        return [{ startTime: slot.startTime, endTime: slot.endTime || dayAvailability.endTime, isFree: slot.isFree || false }];
      }
      if (dayAvailability.startTime) {
        return [{ startTime: dayAvailability.startTime, endTime: dayAvailability.endTime, isFree: false }];
      }
    }
  }

  return [];
};

/**
 * Helper: Get session start time (Earliest) - Backward Compatibility
 */
const getSessionStartTime = (doctor, appointmentDate, consultationMode) => {
  const slots = getSessionSlots(doctor, appointmentDate, consultationMode);
  if (slots.length > 0) {
    return slots[0].startTime;
  }
  return null;
};

/**
 * Helper: Get session end time (Latest) - Backward Compatibility
 */
const getSessionEndTime = (doctor, appointmentDate, consultationMode) => {
  const slots = getSessionSlots(doctor, appointmentDate, consultationMode);
  if (slots.length > 0) {
    return slots[slots.length - 1].endTime;
  }
  return null;
};

/**
 * Helper: Convert time string (HH:MM or HH:MM AM/PM) to minutes from midnight
 */
const timeToMinutes = (timeStr) => {
  if (!timeStr) return null;

  const pmMatch = timeStr.match(/(\d+):(\d+)\s*PM/i);
  if (pmMatch) {
    let hours = parseInt(pmMatch[1], 10);
    const minutes = parseInt(pmMatch[2], 10);
    if (hours !== 12) hours += 12;
    return hours * 60 + minutes;
  }

  const amMatch = timeStr.match(/(\d+):(\d+)\s*AM/i);
  if (amMatch) {
    let hours = parseInt(amMatch[1], 10);
    const minutes = parseInt(amMatch[2], 10);
    if (hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  const match = timeStr.match(/(\d+):(\d+)/);
  if (match) {
    const hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return hours * 60 + minutes;
    }
  }
  return null;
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

// GET /api/patients/doctors
exports.getDoctors = asyncHandler(async (req, res) => {
  const { search, specialty, city, state, providerType, symptom } = req.query;
  const { page, limit, skip } = buildPagination(req);

  const filter = { status: APPROVAL_STATUS.APPROVED, isActive: true };

  // Provider type category (consultants without the field are consultant doctors)
  if (providerType && providerType !== 'undefined') {
    if (providerType === 'consultant_doctor') {
      filter.$or = [{ providerType: 'consultant_doctor' }, { providerType: { $exists: false } }];
    } else {
      filter.providerType = providerType;
    }
  }

  if (specialty && specialty !== 'undefined' && specialty.trim()) {
    filter.specialization = new RegExp(specialty.trim(), 'i');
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
    ])
    : {};

  const finalFilter = Object.keys(searchFilter).length
    ? { $and: [filter, searchFilter] }
    : filter;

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
      .select('firstName lastName providerType subscription specialization services profileImage consultationFee original_fees discount_amount fees clinicDetails bio experienceYears consultationModes sortOrder accessMode')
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
        ...transformDoctorFees(d),
        providerType: d.providerType || 'consultant_doctor',
        canRefer: !getReferralBlockReason(d),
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
        if (!serviceName || serviceRank <= 0) return;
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
  const cacheKey = 'doctors:featured:all';

  const doctors = await (async () => {
    const doctorsList = await Doctor.find({
      status: APPROVAL_STATUS.APPROVED,
      isActive: true,
      isFeatured: true,
    })
      .select('firstName lastName specialization profileImage consultationFee original_fees discount_amount fees clinicDetails bio experienceYears consultationModes isFeatured accessMode')
      .sort({ sortOrder: 1, updatedAt: -1 })
      .limit(10)
      .lean(); // Use lean() for better performance and to get plain objects

    // Transform doctors to ensure fees structure is correct
    return doctorsList.map(transformDoctorFees);
  })();

  return res.status(200).json({
    success: true,
    data: doctors,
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

  // Check if current user is following this doctor
  let isFollowing = false;
  if (req.auth?.id) {
    const follow = await Follow.findOne({ patientId: req.auth.id, doctorId: id });
    isFollowing = !!follow;
  }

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
        isFollowing,
        specializationSearchCount
      },
    },
  });
});

// GET /api/patients/specialties
exports.getSpecialties = asyncHandler(async (req, res) => {
  const specialties = await Specialty.find({ isActive: true })
    .select('name description icon symptoms doctorCount sortOrder')
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  // Dynamically calculate doctorCount for each specialty to ensure accuracy
  const specialtiesWithCounts = await Promise.all(specialties.map(async (specialty) => {
    const count = await Doctor.countDocuments({
      specialization: new RegExp(`^${specialty.name}$`, 'i'),
      status: APPROVAL_STATUS.APPROVED,
      isActive: true
    });

    return {
      ...specialty,
      doctorCount: count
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

  const [doctors, total] = await Promise.all([
    Doctor.find({
      specialization: new RegExp(specialty.name, 'i'),
      status: APPROVAL_STATUS.APPROVED,
      isActive: true,
    })
      .select('firstName lastName specialization profileImage consultationFee original_fees discount_amount fees clinicDetails experienceYears experience sortOrder accessMode')
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Doctor.countDocuments({
      specialization: new RegExp(specialty.name, 'i'),
      status: APPROVAL_STATUS.APPROVED,
      isActive: true,
    }),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: doctors.map(transformDoctorFees),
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

// GET /api/patients/doctors/:id/slots
exports.checkDoctorSlotAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { date, mode = 'IN_PERSON' } = req.query;

  if (!date) {
    return res.status(400).json({
      success: false,
      message: 'Date is required (YYYY-MM-DD)',
    });
  }

  // 1️⃣ Doctor check
  const doctor = await Doctor.findById(id).lean();
  if (!doctor || !isDoctorVisibleToPatients(doctor)) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found',
    });
  }

  if (!isDoctorBookableByPatients(doctor)) {
    return res.status(200).json({
      success: true,
      data: {
        available: false,
        totalSlots: 0,
        bookedSlots: 0,
        availableSlots: 0,
        nextToken: null,
        paymentInfo: {
          dayRequiresPayment: false,
          note: 'Booking is disabled by admin for this doctor',
        },
        accessMode: getDoctorAccessMode(doctor),
        message: 'Booking is currently disabled for this doctor',
        timeSlots: [],
      },
    });
  }

  // 2️⃣ Safe date parsing (timezone-proof)
  let appointmentDate;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y, m, d] = date.split('-').map(Number);
    appointmentDate = new Date(y, m - 1, d, 0, 0, 0, 0);
  } else {
    appointmentDate = new Date(date);
    appointmentDate.setHours(0, 0, 0, 0);
  }

  if (isNaN(appointmentDate.getTime())) {
    return res.status(400).json({
      success: false,
      message: 'Invalid date',
    });
  }

  const normalizedMode = normalizeConsultationMode(mode);
  const dayName = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
  ][appointmentDate.getDay()];

  // 3️⃣ Fetch session slots
  let slots = getSessionSlots(doctor, appointmentDate, normalizedMode);

  // 3.5️⃣ Filter slots for "today" - show only if at least 1 hour before end time
  const now = new Date();
  const isToday = appointmentDate.toDateString() === now.toDateString();

  if (isToday && slots && slots.length > 0) {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    slots = slots.filter(s => {
      const endMins = timeToMinutes(s.endTime);
      const startMins = timeToMinutes(s.startTime);
      if (endMins === null || startMins === null) return true;

      let effectiveEndMins = endMins;
      // Handle midnight crossing (e.g., 10 PM to 2 AM)
      if (endMins < startMins) {
        effectiveEndMins += 1440;
      }

      // Slot is available only if current time is at least 60 minutes before effective end time
      return currentMinutes <= (effectiveEndMins - 60);
    });
  }

  // Helper: check if DAY requires payment (slot may still be free)
  const checkDayRequiresPayment = () => {
    if (!doctor.fees) return false;

    let feeBlock = null;
    if (normalizedMode === 'IN_PERSON') feeBlock = doctor.fees.inPerson;
    if (normalizedMode === 'CALL') feeBlock = doctor.fees.voiceCall;
    if (normalizedMode === 'VIDEO') feeBlock = doctor.fees.videoCall;

    if (!feeBlock || !Array.isArray(feeBlock.selectedDays)) return false;

    const dayLower = dayName.toLowerCase();
    return feeBlock.selectedDays.some(
      d => d && d.toLowerCase() === dayLower
    );
  };

  const dayRequiresPayment = checkDayRequiresPayment();

  // 4️⃣ No slots configured
  if (!slots || slots.length === 0) {
    return res.status(200).json({
      success: true,
      data: {
        available: false,
        totalSlots: 0,
        bookedSlots: 0,
        availableSlots: 0,
        nextToken: null,
        paymentInfo: {
          dayRequiresPayment,
          note: 'Final fee depends on selected slot'
        },
        message: 'Doctor not available on this day',
        timeSlots: []
      }
    });
  }

  // 5️⃣ IN_PERSON → unlimited bookings (session-based)
  if (normalizedMode === 'IN_PERSON') {
    return res.status(200).json({
      success: true,
      data: {
        available: true,
        totalSlots: null,
        bookedSlots: null,
        availableSlots: null,
        nextToken: null,
        paymentInfo: {
          dayRequiresPayment,
          note: 'Final fee depends on selected slot'
        },
        message: 'Clinic available',
        timeSlots: slots.map(s => ({
          ...s,
          isFree: !!s.isFree
        })),
        sessionStartTime: slots[0]?.startTime,
        sessionEndTime: slots[slots.length - 1]?.endTime
      }
    });
  }

  // 6️⃣ Calculate total slots (CALL / VIDEO)
  const avgTime = doctor.averageConsultationMinutes || 20;
  let totalSlots = 0;

  slots.forEach(slot => {
    const start = timeToMinutes(slot.startTime);
    const end = timeToMinutes(slot.endTime);
    if (start === null || end === null) return;

    let duration = end - start;
    if (duration < 0) duration += 1440; // midnight crossing

    // Use Math.round to handle cases where a slot might be 19 mins instead of 20
    // and ensure every valid range has at least 1 slot if it's at least 50% of avgTime
    const slotsInRange = Math.max(0, Math.round(duration / avgTime));
    totalSlots += slotsInRange;
  });

  // 7️⃣ Mode-safe booking filter
  let bookingModes = [];
  if (normalizedMode === 'CALL') {
    bookingModes = ['CALL', 'VOICE_CALL', 'call', 'voice_call'];
  } else if (normalizedMode === 'VIDEO') {
    bookingModes = ['VIDEO', 'VIDEO_CALL', 'video', 'video_call', 'video_meeting'];
  }

  const startOfDay = new Date(appointmentDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(appointmentDate);
  endOfDay.setHours(23, 59, 59, 999);

  const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);

  const bookedSlots = await Appointment.countDocuments({
    doctorId: id,
    appointmentDate: { $gte: startOfDay, $lt: endOfDay },
    consultationMode: { $in: bookingModes },
    status: { $nin: ['cancelled'] },
    $or: [
      { paymentStatus: 'paid' },
      { paymentStatus: 'partial' },
      { paymentStatus: 'free' },
      { paymentStatus: 'pending', createdAt: { $gte: thirtyMinsAgo } }
    ]
  });

  const availableSlots = Math.max(0, totalSlots - bookedSlots);
  const isAvailable = totalSlots > 0 && availableSlots > 0;

  // 8️⃣ Preview next token (approx)
  let nextToken = null;
  if (requiresToken(normalizedMode)) {
    const last = await Appointment.findOne({
      doctorId: id,
      appointmentDate: { $gte: startOfDay, $lt: endOfDay },
      consultationMode: { $in: bookingModes },
      tokenNumber: { $ne: null },
      status: { $nin: ['cancelled'] }
    }).sort({ tokenNumber: -1 }).select('tokenNumber').lean();

    nextToken = last?.tokenNumber ? last.tokenNumber + 1 : 1;
  }

  // 9️⃣ Final response
  return res.status(200).json({
    success: true,
    data: {
      available: isAvailable,
      totalSlots,
      bookedSlots,
      availableSlots,
      nextToken,
      paymentInfo: {
        dayRequiresPayment,
        note: 'Final fee depends on selected slot'
      },
      message: isAvailable
        ? 'Slots available'
        : (totalSlots <= 0 ? 'Invalid configuration' : 'Fully booked'),
      timeSlots: slots.map(s => ({
        ...s,
        isFree: !!s.isFree,
        crossesMidnight:
          timeToMinutes(s.endTime) < timeToMinutes(s.startTime)
      })),
      sessionStartTime: slots[0]?.startTime,
      sessionEndTime: slots[slots.length - 1]?.endTime
    }
  });
});

/**
 * POST /api/patients/doctors/:id/follow - Toggle follow status
 */
exports.toggleFollowDoctor = asyncHandler(async (req, res) => {
  const patientId = req.auth.id;
  const doctorId = req.params.id;

  if (patientId === doctorId) {
    return res.status(400).json({
      success: false,
      message: "Doctors cannot follow themselves",
    });
  }

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  const existingFollow = await Follow.findOne({ patientId, doctorId });

  if (existingFollow) {
    // Unfollow
    await Follow.deleteOne({ _id: existingFollow._id });
    
    // Decrement count atomically
    await Doctor.findByIdAndUpdate(doctorId, { $inc: { followerCount: -1 } });
    
    return res.status(200).json({
      success: true,
      message: "Unfollowed successfully",
      isFollowing: false,
    });
  } else {
    // Follow
    await Follow.create({ patientId, doctorId });
    
    // Increment count atomically
    await Doctor.findByIdAndUpdate(doctorId, { $inc: { followerCount: 1 } });
    
    return res.status(200).json({
      success: true,
      message: "Followed successfully",
      isFollowing: true,
    });
  }
});

/**
 * GET /api/patients/doctors/following - Get followed doctors list
 */
exports.getFollowedDoctors = asyncHandler(async (req, res) => {
  const patientId = req.auth.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const total = await Follow.countDocuments({ patientId });
  const follows = await Follow.find({ patientId })
    .populate({
      path: 'doctorId',
      select: 'firstName lastName specialization profileImage clinicDetails fees consultationFee original_fees discount_amount experienceYears',
    })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  // Filter out any null doctorId (if doctor was deleted) and transform fees
  const doctors = follows
    .map(f => f.doctorId)
    .filter(d => d !== null)
    .map(transformDoctorFees);

  res.status(200).json({
    success: true,
    data: doctors,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * POST /api/patients/doctors/:id/view - Track profile view
 */
exports.recordProfileView = asyncHandler(async (req, res) => {
  const doctorId = req.params.id;
  const viewerId = req.auth?.id; // Optional
  const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const userAgent = req.headers['user-agent'];

  // Cooldown period: 30 minutes
  const cooldownPeriod = 30 * 60 * 1000;
  const cooldownDate = new Date(Date.now() - cooldownPeriod);

  // Check for recent view from same IP or Viewer
  const query = {
    doctorId,
    createdAt: { $gte: cooldownDate },
    $or: [{ ipAddress }]
  };
  
  if (viewerId) {
    query.$or.push({ viewerId });
  }

  const recentView = await ProfileView.findOne(query);

  if (!recentView) {
    // Record new view
    await ProfileView.create({
      doctorId,
      viewerId,
      ipAddress,
      userAgent
    });

    // Increment count atomically
    await Doctor.findByIdAndUpdate(doctorId, { $inc: { viewCount: 1 } });
    
    return res.status(200).json({
      success: true,
      message: "View recorded",
    });
  }

  res.status(200).json({
    success: true,
    message: "View skipped (cooldown active)",
  });
});
