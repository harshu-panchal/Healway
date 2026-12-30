const asyncHandler = require('../../middleware/asyncHandler');
const { ROLES, APPROVAL_STATUS, DOCTOR_ACCESS_MODES, PROVIDER_TYPES } = require('../../utils/constants');
const Doctor = require('../../models/Doctor');
const Follow = require('../../models/Follow');
const GeneralPractitioner = require('../../models/GeneralPractitioner');
const { getDoctorApprovalMissingFields } = require('../../utils/doctorApproval');
const { saveBuffer } = require('../../services/fileUploadService');

const { sendRoleApprovalEmail } = require('../../services/emailService');

const parseName = ({ firstName, lastName, name }) => {
  if (firstName) {
    return {
      firstName: String(firstName).trim(),
      lastName: lastName ? String(lastName).trim() : '',
    };
  }

  if (name) {
    const parts = String(name).trim().split(/\s+/);
    return {
      firstName: parts.shift(),
      lastName: parts.join(' '),
    };
  }

  return { firstName: undefined, lastName: undefined };
};

const toOptionalNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

const processDocumentInputs = async (documents = []) => {
  if (!Array.isArray(documents) || documents.length === 0) return [];

  const processedDocuments = [];

  for (const doc of documents) {
    if (doc?.fileUrl && doc?.name) {
      processedDocuments.push({
        name: doc.name,
        fileUrl: doc.fileUrl,
        uploadedAt: doc.uploadedAt || new Date(),
      });
      continue;
    }

    if (doc?.data && doc?.name) {
      const base64Data = doc.data.includes(',') ? doc.data.split(',')[1] : doc.data;
      const buffer = Buffer.from(base64Data, 'base64');
      const uploadResult = await saveBuffer(buffer, 'healway/documents');

      processedDocuments.push({
        name: doc.name,
        fileUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        uploadedAt: new Date(),
      });
    }
  }

  return processedDocuments;
};

const processClinicImageInputs = async (clinicImages = []) => {
  if (!Array.isArray(clinicImages) || clinicImages.length === 0) return [];

  const processedImages = [];

  for (const img of clinicImages.slice(0, 5)) {
    if (img?.url && !img?.data) {
      processedImages.push({
        url: img.url,
        publicId: img.publicId || img._id?.toString() || 'existing',
        uploadedAt: img.uploadedAt || new Date(),
      });
      continue;
    }

    if (img?.data) {
      const base64Data = img.data.includes(',') ? img.data.split(',')[1] : img.data;
      const buffer = Buffer.from(base64Data, 'base64');
      const uploadResult = await saveBuffer(buffer, 'healway/clinics');

      processedImages.push({
        url: uploadResult.url,
        publicId: uploadResult.publicId,
        uploadedAt: new Date(),
      });
    }
  }

  return processedImages;
};

const processProfileImageInput = async (profileImage) => {
  if (!profileImage) return undefined;

  // If it's already a URL
  if (typeof profileImage === 'string') {
    if (profileImage.startsWith('http://') || profileImage.startsWith('https://') || profileImage.startsWith('/')) {
      return profileImage;
    }
    if (profileImage.startsWith('data:')) {
      const base64Data = profileImage.includes(',') ? profileImage.split(',')[1] : profileImage;
      const buffer = Buffer.from(base64Data, 'base64');
      const uploadResult = await saveBuffer(buffer, 'healway/doctors');
      return uploadResult.url;
    }
  }

  // If it's an object containing base64 data
  if (typeof profileImage === 'object') {
    if (profileImage.url) return profileImage.url;
    if (profileImage.data) {
      const base64Data = profileImage.data.includes(',') ? profileImage.data.split(',')[1] : profileImage.data;
      const buffer = Buffer.from(base64Data, 'base64');
      const uploadResult = await saveBuffer(buffer, 'healway/doctors');
      return uploadResult.url;
    }
  }

  return undefined;
};

/**
 * Helper to build basic pagination options
 */
const buildPagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 1000);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

/**
 * Build common search filter for name / email / phone fields
 */
const buildSearchFilter = (search, fields = []) => {
  if (!search || !search.trim() || !fields.length) return {};

  const cleanSearch = search.trim();
  const regex = new RegExp(cleanSearch, 'i');

  const orConditions = fields.map((field) => ({ [field]: regex }));

  // Add support for combined name search if both name fields are present
  if (fields.includes('firstName') && fields.includes('lastName')) {
    orConditions.push({
      $expr: {
        $regexMatch: {
          input: { $concat: ['$firstName', ' ', '$lastName'] },
          regex: cleanSearch,
          options: 'i',
        },
      },
    });
  }

  return { $or: orConditions };
};

// ────────────────────────────────────────────────────────────────
// DOCTORS
// ────────────────────────────────────────────────────────────────

// GET /api/admin/doctors
exports.getDoctors = asyncHandler(async (req, res) => {
  const { status, specialty, sortBy, sortOrder, providerType } = req.query;
  const { page, limit, skip } = buildPagination(req);

  const filter = {};

  if (status && Object.values(APPROVAL_STATUS).includes(status)) {
    filter.status = status;
  }

  if (specialty && specialty.trim()) {
    filter.specialization = new RegExp(specialty.trim(), 'i');
  }

  if (providerType && providerType !== 'all') {
    if (providerType === 'consultant_doctor') {
      filter.$or = [{ providerType: 'consultant_doctor' }, { providerType: { $exists: false } }];
    } else {
      filter.providerType = providerType;
    }
  }

  const searchFilter = buildSearchFilter(req.query.search, [
    'firstName',
    'lastName',
    'email',
    'phone',
    'licenseNumber',
    'specialization',
  ]);

  const finalFilter = Object.keys(searchFilter).length
    ? { $and: [filter, searchFilter] }
    : filter;

  const sort = {};
  if (sortBy) {
    const normalizedSortOrder = sortOrder === 'asc' ? 1 : -1;
    sort[sortBy] = normalizedSortOrder;
  } else {
    // Default sort: sortOrder (asc) then createdAt (desc)
    sort.sortOrder = 1;
    sort.createdAt = -1;
  }

  const [items, total, summaryAgg] = await Promise.all([
    Doctor.find(finalFilter)
      .select('-password -documents -clinicDetails.images -digitalSignature -availability -availabilitySlots -blockedDates -breakTimes -temporaryAvailability -fcmTokens -fcmTokenMobile -bio -education')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(finalFilter),
    Doctor.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          verified: { $sum: { $cond: [{ $eq: ['$status', APPROVAL_STATUS.APPROVED] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ['$status', APPROVAL_STATUS.PENDING] }, 1, 0] } },
          rejected: { $sum: { $cond: [{ $eq: ['$status', APPROVAL_STATUS.REJECTED] }, 1, 0] } },
          featured: { $sum: { $cond: [{ $eq: ['$isFeatured', true] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] || { total: 0, verified: 0, pending: 0, rejected: 0, featured: 0 };
  delete summary._id;

  return res.status(200).json({
    success: true,
    data: {
      items,
      summary,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

// POST /api/admin/doctors
exports.createDoctor = asyncHandler(async (req, res) => {
  const adminId = req.auth?.id;
  const {
    name,
    firstName,
    lastName,
    email,
    phone,
    gender,
    specialization,
    licenseNumber,
    experienceYears,
    education,
    qualification,
    bio,
    languages,
    services,
    consultationModes,
    clinicName,
    clinicAddress,
    clinicDetails,
    documents,
    clinicImages,
    consultationFee,
    original_fees,
    discount_amount,
    fees,
    isDoctor = true,
    profileImage,
    providerType,
    availabilitySlots,
    sortOrder,
  } = req.body;

  const resolvedType = Object.values(PROVIDER_TYPES).includes(providerType) ? providerType : PROVIDER_TYPES.CONSULTANT_DOCTOR;
  const isConsultant = resolvedType === PROVIDER_TYPES.CONSULTANT_DOCTOR;

  const resolvedName = parseName({ name, firstName, lastName });
  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
  const normalizedPhone = phone ? String(phone).trim() : '';
  const normalizedLicense = licenseNumber ? String(licenseNumber).trim() : '';

  if (
    !resolvedName.firstName ||
    !normalizedEmail ||
    !normalizedPhone ||
    !gender ||
    (isConsultant && !specialization) ||
    !normalizedLicense
  ) {
    return res.status(400).json({
      success: false,
      message: 'Required fields missing. Provide first name, email, phone, gender, specialization, and license number.',
    });
  }

  if (experienceYears !== undefined && experienceYears !== null && Number(experienceYears) < 0) {
    return res.status(400).json({
      success: false,
      message: 'Experience years cannot be a negative value.',
    });
  }

  const [existingEmail, existingPhone, existingLicense] = await Promise.all([
    Doctor.findOne({ email: normalizedEmail }),
    Doctor.findOne({ phone: normalizedPhone }),
    Doctor.findOne({ licenseNumber: normalizedLicense }),
  ]);

  if (existingEmail) {
    return res.status(400).json({ success: false, message: 'Email already registered.' });
  }

  if (existingPhone) {
    return res.status(400).json({ success: false, message: 'Phone number already registered.' });
  }

  if (existingLicense) {
    return res.status(400).json({ success: false, message: 'License number already registered.' });
  }

  const clinicPayload = clinicDetails ? { ...clinicDetails } : {};
  if (clinicName) clinicPayload.name = String(clinicName).trim();
  if (clinicAddress) clinicPayload.address = clinicAddress;
  const processedDocuments = await processDocumentInputs(documents);
  const processedClinicImages = await processClinicImageInputs(clinicImages);
  if (processedClinicImages.length > 0) clinicPayload.images = processedClinicImages;
  const processedProfileImage = await processProfileImageInput(profileImage);

  const originalFee = toOptionalNumber(original_fees);
  const discountAmount = toOptionalNumber(discount_amount) || 0;
  const finalFee = toOptionalNumber(consultationFee);
  const inPersonOriginal = originalFee ?? finalFee ?? 0;
  const inPersonFinal = Math.max(0, finalFee ?? (inPersonOriginal - discountAmount));

  let resolvedSortOrder = toOptionalNumber(sortOrder);
  if (resolvedSortOrder === undefined) {
    const lastDoctor = await Doctor.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
    resolvedSortOrder = (lastDoctor?.sortOrder ?? 0) + 1;
  }

  const doctor = await Doctor.create({
    firstName: resolvedName.firstName,
    profileImage: processedProfileImage,
    lastName: resolvedName.lastName || '',
    email: normalizedEmail,
    phone: normalizedPhone,
    gender,
    providerType: resolvedType,
    sortOrder: resolvedSortOrder,
    specialization: specialization ? String(specialization).trim() : undefined,
    licenseNumber: normalizedLicense,
    experienceYears: toOptionalNumber(experienceYears),
    education: Array.isArray(education) ? education.filter((item) => item?.institution || item?.degree || item?.year) : [],
    qualification: qualification || undefined,
    bio: bio || undefined,
    languages: Array.isArray(languages) ? languages.filter(Boolean) : [],
    services: Array.isArray(services) ? services.filter(Boolean) : [],
    consultationModes: Array.isArray(consultationModes) ? consultationModes.filter(Boolean) : [],
    clinicDetails: Object.keys(clinicPayload).length ? clinicPayload : undefined,
    documents: processedDocuments,
    ...(availabilitySlots && typeof availabilitySlots === 'object' ? { availabilitySlots } : {}),
    original_fees: inPersonOriginal,
    discount_amount: discountAmount,
    consultationFee: inPersonFinal,
    fees: {
      inPerson: {
        original: fees?.inPerson?.original ?? inPersonOriginal,
        discount: fees?.inPerson?.discount ?? discountAmount,
        final: fees?.inPerson?.final ?? inPersonFinal,
      },
      videoCall: {
        original: fees?.videoCall?.original ?? 0,
        discount: fees?.videoCall?.discount ?? 0,
        final: fees?.videoCall?.final ?? 0,
      },
      voiceCall: {
        original: fees?.voiceCall?.original ?? 0,
        discount: fees?.voiceCall?.discount ?? 0,
        final: fees?.voiceCall?.final ?? 0,
      },
      homeVisit: {
        original: fees?.homeVisit?.original ?? 0,
        discount: fees?.homeVisit?.discount ?? 0,
        final: fees?.homeVisit?.final ?? 0,
      },
      followUp: toOptionalNumber(fees?.followUp ?? fees?.followup) ?? 0,
    },
    isDoctor: Boolean(isDoctor),
    status: APPROVAL_STATUS.APPROVED,
    isActive: true,
    approvedAt: new Date(),
    approvedBy: adminId,
  });

  return res.status(201).json({
    success: true,
    message: 'Doctor created and approved successfully.',
    data: doctor,
  });
});

// GET /api/admin/doctors/:id
exports.getDoctorById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  return res.status(200).json({
    success: true,
    data: doctor,
  });
});

// GET /api/admin/doctors/:id/stats  -> referrals received by this provider
exports.getDoctorStats = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { filter = 'all' } = req.query; // 'all' or 'today'

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({ success: false, message: 'Doctor not found.' });
  }

  const Referral = require('../../models/Referral');
  const Patient = require('../../models/GeneralPractitioner');

  const query = { providerId: doctor._id };
  if (filter === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    query.createdAt = { $gte: start, $lte: end };
  }

  const referrals = await Referral.find(query).sort({ createdAt: -1 }).lean();

  const statusBreakdown = {};
  referrals.forEach((r) => {
    statusBreakdown[r.status] = (statusBreakdown[r.status] || 0) + 1;
  });

  const byReferrer = new Map();
  referrals.forEach((r) => {
    const key = String(r.referrerId);
    if (!byReferrer.has(key)) byReferrer.set(key, []);
    byReferrer.get(key).push(r);
  });

  const gps = await Patient.find({ _id: { $in: [...byReferrer.keys()] } })
    .select('firstName lastName degree profession phone')
    .lean();
  const gpById = Object.fromEntries(gps.map((g) => [String(g._id), g]));

  const referrers = [...byReferrer.entries()]
    .map(([gpId, list]) => {
      const gp = gpById[gpId];
      return {
        referrerId: gpId,
        name: gp ? `${gp.firstName} ${gp.lastName || ''}`.trim() : 'Unknown',
        degree: gp?.degree || '',
        phone: gp?.phone || '',
        totalReferrals: list.length,
        referrals: list.map((r) => ({
          referralId: r._id,
          patientName: r.patient?.name,
          status: r.status,
          createdAt: r.createdAt,
        })),
      };
    })
    .sort((a, b) => b.totalReferrals - a.totalReferrals);

  return res.status(200).json({
    success: true,
    data: {
      doctorId: id,
      doctorName: `${doctor.firstName} ${doctor.lastName || ''}`.trim(),
      filter,
      stats: {
        totalReferrals: referrals.length,
        totalReferrers: referrers.length,
        statusBreakdown,
      },
      referrers,
    },
  });
});

// PATCH /api/admin/doctors/:id/verify
exports.verifyDoctor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const adminId = req.auth?.id;

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  const missingFields = getDoctorApprovalMissingFields(doctor);
  if (missingFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Complete all doctor profile fields before approval.',
      data: {
        missingFields,
      },
    });
  }

  doctor.status = APPROVAL_STATUS.APPROVED;
  doctor.rejectionReason = undefined;
  doctor.approvedAt = new Date();
  doctor.approvedBy = adminId;

  await doctor.save();

  // Cache invalidation removed (Redis removed)

  // Get admin details for notifications
  const Admin = require('../../models/Admin');
  const admin = await Admin.findById(adminId).select('name email');

  // Send approval email to doctor with admin details
  if (doctor.email) {
    sendRoleApprovalEmail({
      role: 'doctor',
      email: doctor.email,
      status: APPROVAL_STATUS.APPROVED,
      adminName: admin?.name || 'Admin',
      doctorName: `${doctor.firstName} ${doctor.lastName || ''}`.trim(),
      specialization: doctor.specialization,
      approvedAt: doctor.approvedAt,
    }).catch((error) => {
      console.error('Failed to send approval email to doctor:', error);
      // Don't fail the request if email fails
    });
  }

  // Create in-app notification for doctor
  try {
    const { createNotification } = require('../../services/notificationService');
    const doctorName = `${doctor.firstName} ${doctor.lastName || ''}`.trim();
    const adminName = admin?.name || 'Admin';

    await createNotification({
      userId: id,
      userType: 'doctor',
      type: 'system',
      title: 'Account Approved',
      message: `Your registration has been approved by ${adminName}. You can now sign in and start using the platform.`,
      data: {
        adminId: adminId,
        adminName: adminName,
        approvedAt: doctor.approvedAt,
        specialization: doctor.specialization,
        doctorName: doctorName,
        status: 'approved',
      },
      priority: 'high',
      actionUrl: '/doctor/dashboard',
      icon: 'approval',
      sendEmail: false, // Email already sent above
      emitSocket: true,
    }).catch((error) => {
      console.error('Error creating doctor approval notification:', error);
    });
  } catch (error) {
    console.error('Error creating doctor approval notification:', error);
  }

  return res.status(200).json({
    success: true,
    message: 'Doctor approved successfully.',
    data: doctor,
  });
});

// PATCH /api/admin/doctors/:id/reject
exports.rejectDoctor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  const adminId = req.auth?.id;

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  doctor.status = APPROVAL_STATUS.REJECTED;
  const rejectionReason = reason && String(reason).trim()
    ? String(reason).trim()
    : 'Rejected by admin.';
  doctor.rejectionReason = rejectionReason;
  doctor.approvedAt = undefined;
  doctor.approvedBy = adminId;

  await doctor.save();

  // Cache invalidation removed (Redis removed)

  // Send rejection email to doctor
  if (doctor.email) {
    sendRoleApprovalEmail({
      role: 'doctor',
      email: doctor.email,
      status: APPROVAL_STATUS.REJECTED,
      reason: rejectionReason,
    }).catch((error) => {
      console.error('Failed to send rejection email to doctor:', error);
      // Don't fail the request if email fails
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Doctor rejected successfully.',
    data: doctor,
  });
});

// Helper: sort featured doctors deterministically by featuredOrder (1, 2, 3...) with fallback for legacy 0/unset
const sortFeaturedDoctorsList = (doctors = []) =>
  [...doctors].sort((a, b) => {
    const orderA = a.featuredOrder > 0 ? a.featuredOrder : Number.MAX_SAFE_INTEGER;
    const orderB = b.featuredOrder > 0 ? b.featuredOrder : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    const sortA = a.sortOrder ?? 0;
    const sortB = b.sortOrder ?? 0;
    if (sortA !== sortB) return sortA - sortB;
    return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
  });

// GET /api/admin/doctors/featured
exports.getFeaturedDoctors = asyncHandler(async (req, res) => {
  const doctors = await Doctor.find({ isFeatured: true })
    .select('firstName lastName specialization profileImage clinicDetails status isActive accessMode isFeatured featuredOrder sortOrder updatedAt')
    .lean();

  return res.status(200).json({
    success: true,
    data: sortFeaturedDoctorsList(doctors),
  });
});

// PATCH /api/admin/doctors/featured/reorder
exports.reorderFeaturedDoctors = asyncHandler(async (req, res) => {
  const { orders } = req.body; // Array of { id, featuredOrder }

  if (!orders || !Array.isArray(orders)) {
    return res.status(400).json({
      success: false,
      message: 'Orders array is required.',
    });
  }

  if (orders.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No featured doctors to reorder.',
    });
  }

  const bulkOps = orders
    .filter((item) => item.id && item.featuredOrder !== undefined)
    .map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: { featuredOrder: Math.max(1, Number(item.featuredOrder) || 1) } },
      },
    }));

  if (bulkOps.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid featured orders data provided.',
    });
  }

  await Doctor.bulkWrite(bulkOps);

  return res.status(200).json({
    success: true,
    message: 'Featured doctors order updated successfully.',
  });
});

// PATCH /api/admin/doctors/:id/toggle-featured
exports.toggleFeatured = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isFeatured } = req.body;
  const nextFeatured = Boolean(isFeatured);

  let nextFeaturedOrder = 0;
  if (nextFeatured) {
    const existing = await Doctor.findById(id).select('featuredOrder').lean();
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }
    if (existing.featuredOrder > 0) {
      nextFeaturedOrder = existing.featuredOrder;
    } else {
      const highest = await Doctor.findOne({ isFeatured: true, featuredOrder: { $gt: 0 } })
        .sort({ featuredOrder: -1 })
        .select('featuredOrder')
        .lean();
      nextFeaturedOrder = (highest?.featuredOrder || 0) + 1;
    }
  }

  // Use findByIdAndUpdate to avoid triggering full document validation on unrelated fields
  // which might have legacy invalid data (e.g. 'call' instead of 'voice_call' in consultationModes)
  const doctor = await Doctor.findByIdAndUpdate(
    id,
    { $set: { isFeatured: nextFeatured, featuredOrder: nextFeaturedOrder } },
    { new: true, runValidators: false }
  );

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  // Cache invalidation removed (Redis removed)

  return res.status(200).json({
    success: true,
    message: `Doctor ${nextFeatured ? 'marked as featured' : 'removed from featured'} successfully.`,
    data: doctor,
  });
});

// PATCH /api/admin/doctors/:id
exports.updateDoctor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    name,
    firstName,
    lastName,
    email,
    phone,
    gender,
    specialization,
    licenseNumber,
    experienceYears,
    education,
    qualification,
    bio,
    languages,
    services,
    consultationModes,
    clinicName,
    clinicAddress,
    clinicDetails,
    documents,
    clinicImages,
    consultationFee,
    original_fees,
    discount_amount,
    fees,
    isActive,
    isDoctor,
    profileImage,
    providerType,
    availabilitySlots,
    sortOrder,
  } = req.body;

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  if (experienceYears !== undefined && experienceYears !== null && Number(experienceYears) < 0) {
    return res.status(400).json({
      success: false,
      message: 'Experience years cannot be a negative value.',
    });
  }

  const resolvedName = parseName({ name, firstName, lastName });
  if (resolvedName.firstName) doctor.firstName = resolvedName.firstName;
  if (resolvedName.lastName !== undefined) doctor.lastName = resolvedName.lastName;

  if (email) doctor.email = String(email).trim().toLowerCase();
  if (phone) doctor.phone = String(phone).trim();
  if (gender) doctor.gender = gender;
  if (Object.values(PROVIDER_TYPES).includes(providerType)) doctor.providerType = providerType;
  if (specialization) doctor.specialization = String(specialization).trim();
  if (licenseNumber) doctor.licenseNumber = String(licenseNumber).trim();
  if (experienceYears !== undefined) doctor.experienceYears = toOptionalNumber(experienceYears);
  if (qualification !== undefined) doctor.qualification = qualification;
  if (bio !== undefined) doctor.bio = bio;
  if (isActive !== undefined) doctor.isActive = Boolean(isActive);
  if (isDoctor !== undefined) doctor.isDoctor = Boolean(isDoctor);
  if (sortOrder !== undefined && sortOrder !== null && sortOrder !== '' && Number.isFinite(Number(sortOrder))) {
    doctor.sortOrder = Math.max(0, parseInt(sortOrder, 10));
  }

  if (profileImage !== undefined) {
    if (profileImage === null || profileImage === '') {
      doctor.profileImage = undefined;
    } else {
      doctor.profileImage = await processProfileImageInput(profileImage);
    }
  }

  if (Array.isArray(languages)) doctor.languages = languages.filter(Boolean);
  if (Array.isArray(services)) doctor.services = services.filter(Boolean);
  if (Array.isArray(consultationModes)) doctor.consultationModes = consultationModes.filter(Boolean);
  if (Array.isArray(education)) {
    doctor.education = education.filter((item) => item?.institution || item?.degree || item?.year);
  }

  const existingClinic = doctor.clinicDetails?.toObject ? doctor.clinicDetails.toObject() : (doctor.clinicDetails || {});
  const clinicPayload = clinicDetails ? { ...existingClinic, ...clinicDetails } : { ...existingClinic };
  if (clinicName) clinicPayload.name = String(clinicName).trim();
  if (clinicAddress) clinicPayload.address = clinicAddress;
  if (documents !== undefined) {
    doctor.documents = await processDocumentInputs(documents);
  }
  if (clinicImages !== undefined) {
    clinicPayload.images = await processClinicImageInputs(clinicImages);
  }
  if (Object.keys(clinicPayload).length) {
    doctor.clinicDetails = clinicPayload;
    doctor.markModified('clinicDetails');
  }
  if (availabilitySlots && typeof availabilitySlots === 'object') {
    const existingSlots = doctor.availabilitySlots?.toObject
      ? doctor.availabilitySlots.toObject()
      : (doctor.availabilitySlots || {});
    doctor.availabilitySlots = {
      ...existingSlots,
      ...availabilitySlots,
    };
    doctor.markModified('availabilitySlots');
  }

  const originalFee = toOptionalNumber(original_fees);
  const discountAmount = toOptionalNumber(discount_amount);
  const finalFee = toOptionalNumber(consultationFee);

  if (originalFee !== undefined) doctor.original_fees = originalFee;
  if (discountAmount !== undefined) doctor.discount_amount = discountAmount;
  if (finalFee !== undefined) doctor.consultationFee = finalFee;

  // Update nested fees object if needed
  if (fees || originalFee !== undefined || discountAmount !== undefined || finalFee !== undefined) {
    const existingFees = doctor.fees?.toObject ? doctor.fees.toObject() : (doctor.fees || {});
    const existingInPerson = existingFees.inPerson || {};
    const existingVideoCall = existingFees.videoCall || {};
    const existingVoiceCall = existingFees.voiceCall || {};
    const existingHomeVisit = existingFees.homeVisit || {};

    doctor.fees = {
      ...existingFees,
      inPerson: {
        ...existingInPerson,
        original: fees?.inPerson?.original ?? originalFee ?? existingInPerson.original ?? doctor.original_fees ?? 0,
        discount: fees?.inPerson?.discount ?? discountAmount ?? existingInPerson.discount ?? doctor.discount_amount ?? 0,
        final: fees?.inPerson?.final ?? finalFee ?? existingInPerson.final ?? doctor.consultationFee ?? 0,
      },
      videoCall: {
        ...existingVideoCall,
        original: fees?.videoCall?.original ?? existingVideoCall.original ?? 0,
        discount: fees?.videoCall?.discount ?? existingVideoCall.discount ?? 0,
        final: fees?.videoCall?.final ?? existingVideoCall.final ?? 0,
      },
      voiceCall: {
        ...existingVoiceCall,
        original: fees?.voiceCall?.original ?? existingVoiceCall.original ?? 0,
        discount: fees?.voiceCall?.discount ?? existingVoiceCall.discount ?? 0,
        final: fees?.voiceCall?.final ?? existingVoiceCall.final ?? 0,
      },
      homeVisit: {
        ...existingHomeVisit,
        original: fees?.homeVisit?.original ?? existingHomeVisit.original ?? 0,
        discount: fees?.homeVisit?.discount ?? existingHomeVisit.discount ?? 0,
        final: fees?.homeVisit?.final ?? existingHomeVisit.final ?? 0,
      },
      followUp: toOptionalNumber(fees?.followUp ?? fees?.followup) ?? existingFees.followUp ?? 0,
    };
  }

  await doctor.save({ runValidators: false });

  return res.status(200).json({
    success: true,
    message: 'Doctor updated successfully.',
    data: doctor,
  });
});

// DELETE /api/admin/doctors/:id
exports.deleteDoctor = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const doctor = await Doctor.findByIdAndDelete(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Doctor deleted successfully.',
  });
});

// PATCH /api/admin/doctors/:id/toggle-status
exports.toggleDoctorStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { accessMode } = req.body || {};

  const doctor = await Doctor.findById(id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  const validAccessModes = Object.values(DOCTOR_ACCESS_MODES);
  let nextAccessMode = accessMode;

  if (nextAccessMode !== undefined && !validAccessModes.includes(nextAccessMode)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid doctor access mode.',
    });
  }

  if (!nextAccessMode) {
    nextAccessMode = doctor.isActive === false
      ? DOCTOR_ACCESS_MODES.ACTIVE
      : DOCTOR_ACCESS_MODES.HIDDEN;
  }

  const isRestrictingDoctorAccess = nextAccessMode !== DOCTOR_ACCESS_MODES.ACTIVE;
  doctor.accessMode = nextAccessMode;
  doctor.isActive = nextAccessMode !== DOCTOR_ACCESS_MODES.HIDDEN;
  doctor.authRevokedAt = isRestrictingDoctorAccess ? new Date() : null;
  await doctor.save({ runValidators: false });

  const statusLabelMap = {
    [DOCTOR_ACCESS_MODES.ACTIVE]: 'activated',
    [DOCTOR_ACCESS_MODES.HIDDEN]: 'hidden from patients and login-disabled',
    [DOCTOR_ACCESS_MODES.VISIBLE_UNBOOKABLE]: 'shown to patients with booking disabled',
  };

  return res.status(200).json({
    success: true,
    message: `Doctor ${statusLabelMap[doctor.accessMode] || 'updated'} successfully.`,
    data: { isActive: doctor.isActive, accessMode: doctor.accessMode },
  });
});

// PATCH /api/admin/doctors/reorder
exports.updateDoctorsOrder = asyncHandler(async (req, res) => {
  const { orders } = req.body; // Array of { id, sortOrder }

  if (!orders || !Array.isArray(orders)) {
    return res.status(400).json({
      success: false,
      message: 'Orders array is required.',
    });
  }

  if (orders.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No doctors to reorder.',
    });
  }

  const bulkOps = orders
    .filter(item => item.id && item.sortOrder !== undefined)
    .map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: { sortOrder: Number(item.sortOrder) } },
      },
    }));

  if (bulkOps.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid orders data provided.',
    });
  }

  try {
    await Doctor.bulkWrite(bulkOps);

    return res.status(200).json({
      success: true,
      message: 'Doctors reordered successfully.',
    });
  } catch (error) {
    console.error('Bulk reorder error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reorder doctors. Some IDs might be invalid.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

// ────────────────────────────────────────────────────────────────
// PATIENTS
// ────────────────────────────────────────────────────────────────



// ────────────────────────────────────────────────────────────────
// VERIFICATIONS OVERVIEW
// ────────────────────────────────────────────────────────────────

// GET /api/admin/verifications/pending
exports.getPendingVerifications = asyncHandler(async (req, res) => {
  const { type, limit: rawLimit } = req.query;
  const limit = Math.min(Math.max(parseInt(rawLimit, 10) || 20, 1), 1000);

  const baseFilter = { status: APPROVAL_STATUS.PENDING, submittedForApprovalAt: { $ne: null } };

  // Select all fields - no need to exclude anything for verification details
  const [doctors] = await Promise.all([
    (type && type !== ROLES.DOCTOR) ? [] : Doctor.find(baseFilter).select('-password').lean(),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      doctors,
    },
  });
});

/**
 * GET /api/admin/doctors-popularity - Get all doctors with followers and views count
 */
exports.getDoctorPopularityStats = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req);
  const { sortBy = 'followerCount', sortOrder = 'desc' } = req.query;

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [items, total] = await Promise.all([
    Doctor.find({ status: APPROVAL_STATUS.APPROVED })
      .select('firstName lastName specialization profileImage followerCount viewCount createdAt')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Doctor.countDocuments({ status: APPROVAL_STATUS.APPROVED }),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1
      }
    }
  });
});

// PATCH /api/admin/doctors/:id/update-counts
exports.updateDoctorCounts = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { followerCount, viewCount } = req.body;

  const updateFields = {};
  if (followerCount !== undefined) {
    updateFields.followerCount = Math.max(0, parseInt(followerCount, 10) || 0);
  }
  if (viewCount !== undefined) {
    updateFields.viewCount = Math.max(0, parseInt(viewCount, 10) || 0);
  }

  if (Object.keys(updateFields).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No valid fields to update.',
    });
  }

  const doctor = await Doctor.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { new: true, runValidators: true }
  );

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Doctor counts updated successfully.',
    data: {
      followerCount: doctor.followerCount,
      viewCount: doctor.viewCount,
    },
  });
});

// GET /api/admin/doctors/:id/followers
exports.getDoctorFollowers = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const doctor = await Doctor.findById(id).select('firstName lastName followerCount viewCount').lean();

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  const follows = await Follow.find({ doctorId: id })
    .populate('patientId', 'firstName lastName email phone registeringAs degree profession profileImage isActive')
    .sort({ createdAt: -1 })
    .lean();

  const followers = follows
    .filter((f) => f.patientId)
    .map((f) => ({
      followId: f._id,
      _id: f.patientId._id,
      firstName: f.patientId.firstName,
      lastName: f.patientId.lastName,
      email: f.patientId.email,
      phone: f.patientId.phone,
      registeringAs: f.patientId.registeringAs || 'doctor',
      degree: f.patientId.degree,
      profession: f.patientId.profession,
      profileImage: f.patientId.profileImage,
      isActive: f.patientId.isActive,
      followedAt: f.createdAt,
    }));

  return res.status(200).json({
    success: true,
    data: {
      doctor,
      followers,
    },
  });
});

// GET /api/admin/doctors/:id/followers/candidates?search=...
exports.getAvailableFollowerCandidates = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const search = String(req.query.search || '').trim();

  const doctorExists = await Doctor.exists({ _id: id });
  if (!doctorExists) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found.',
    });
  }

  const existingFollowerIds = await Follow.find({ doctorId: id }).distinct('patientId');
  const filter = { _id: { $nin: existingFollowerIds } };

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { firstName: regex },
      { lastName: regex },
      { email: regex },
      { phone: regex },
    ];
  }

  const candidates = await GeneralPractitioner.find(filter)
    .select('firstName lastName email phone registeringAs degree profession profileImage isActive')
    .sort({ firstName: 1, lastName: 1 })
    .limit(25)
    .lean();

  return res.status(200).json({
    success: true,
    data: { candidates },
  });
});

// POST /api/admin/doctors/:id/followers
exports.addDoctorFollower = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { patientId } = req.body;

  if (!patientId) {
    return res.status(400).json({
      success: false,
      message: 'Follower user ID is required.',
    });
  }

  const [doctor, patient] = await Promise.all([
    Doctor.findById(id).select('_id followerCount').lean(),
    GeneralPractitioner.findById(patientId)
      .select('firstName lastName email phone registeringAs degree profession profileImage isActive')
      .lean(),
  ]);

  if (!doctor) {
    return res.status(404).json({ success: false, message: 'Doctor not found.' });
  }
  if (!patient) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  const key = { patientId: patient._id, doctorId: doctor._id };
  const result = await Follow.updateOne(key, { $setOnInsert: key }, { upsert: true });

  let followerCount = doctor.followerCount || 0;
  if (result.upsertedCount > 0) {
    const updated = await Doctor.findOneAndUpdate(
      { _id: doctor._id },
      [{ $set: { followerCount: { $max: [0, { $add: [{ $ifNull: ['$followerCount', 0] }, 1] }] } } }],
      { new: true, projection: { followerCount: 1 } }
    ).lean();
    followerCount = updated?.followerCount || 0;
  }

  return res.status(result.upsertedCount > 0 ? 201 : 200).json({
    success: true,
    message: result.upsertedCount > 0 ? 'Follower added successfully.' : 'User is already following this doctor.',
    data: {
      followerCount,
      added: result.upsertedCount > 0,
      follower: {
        ...patient,
        registeringAs: patient.registeringAs || 'doctor',
        followedAt: new Date(),
      },
    },
  });
});

// DELETE /api/admin/doctors/:id/followers/:patientId
exports.removeDoctorFollower = asyncHandler(async (req, res) => {
  const { id, patientId } = req.params;

  const doctorExists = await Doctor.exists({ _id: id });
  if (!doctorExists) {
    return res.status(404).json({ success: false, message: 'Doctor not found.' });
  }

  const removed = await Follow.findOneAndDelete({ patientId, doctorId: id });
  if (!removed) {
    return res.status(404).json({
      success: false,
      message: 'Follower not found for this doctor.',
    });
  }

  const updated = await Doctor.findOneAndUpdate(
    { _id: id },
    [{ $set: { followerCount: { $max: [0, { $add: [{ $ifNull: ['$followerCount', 0] }, -1] }] } } }],
    { new: true, projection: { followerCount: 1 } }
  ).lean();

  return res.status(200).json({
    success: true,
    message: 'Follower removed successfully.',
    data: {
      followerCount: updated?.followerCount || 0,
    },
  });
});

