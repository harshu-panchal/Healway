const asyncHandler = require('../../middleware/asyncHandler');
const DoctorDirectory = require('../../models/DoctorDirectory');
const Doctor = require('../../models/Doctor');
const GeneralPractitioner = require('../../models/GeneralPractitioner');
const DirectorySpecialization = require('../../models/DirectorySpecialization');
const { APPROVAL_STATUS, PROVIDER_TYPES } = require('../../utils/constants');
const { uploadImage, deleteFile } = require('../../services/fileUploadService');

const formatClinicAddress = (clinicDetails) => {
  const addr = clinicDetails?.address;
  if (!addr) return '';
  return [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode]
    .filter(Boolean)
    .join(', ');
};

const getProviderCategoryLabel = (providerType) => {
  switch (providerType) {
    case PROVIDER_TYPES.LABORATORY:
      return 'LABORATORY';
    case PROVIDER_TYPES.RADIOLOGY_CENTRE:
    case PROVIDER_TYPES.SONOGRAPHY_CENTRE:
    case PROVIDER_TYPES.XRAY_CENTRE:
    case PROVIDER_TYPES.MRI_CENTRE:
      return 'RADIOLOGY CENTRE';
    case PROVIDER_TYPES.OTHER_SPECIALIST:
      return 'OTHER SPECIALIST';
    default:
      return 'CONSULTANT DOCTOR';
  }
};

// GET /api/public/doctors-directory
exports.getDirectoryDoctors = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const specialization = String(req.query.specialization || '').trim().toLowerCase();

  const [directoryDocs, registeredDoctors, generalPractitioners] = await Promise.all([
    DoctorDirectory.find({ isSample: { $ne: true } }).sort({ createdAt: -1 }).lean(),
    Doctor.find({ status: APPROVAL_STATUS.APPROVED, isActive: true })
      .select('firstName lastName providerType specialization clinicDetails phone status profileImage')
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean(),
    GeneralPractitioner.find({ registeringAs: 'doctor', isActive: true })
      .select('firstName lastName degree profession address phone profileImage')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const mappedRegistered = registeredDoctors.map((doc) => {
    const fullName = [doc.firstName, doc.lastName].filter(Boolean).join(' ').trim();
    const isCentre = [
      PROVIDER_TYPES.LABORATORY,
      PROVIDER_TYPES.RADIOLOGY_CENTRE,
      PROVIDER_TYPES.SONOGRAPHY_CENTRE,
      PROVIDER_TYPES.XRAY_CENTRE,
      PROVIDER_TYPES.MRI_CENTRE,
    ].includes(doc.providerType);
    const clinicName = doc.clinicDetails?.name || '';
    const doctorTitle = fullName
      ? (fullName.toLowerCase().startsWith('dr.') ? fullName : `Dr. ${fullName}`)
      : 'Doctor';

    return {
      _id: `doctor-${doc._id}`,
      name: isCentre ? (clinicName || doctorTitle) : doctorTitle,
      subName: isCentre && fullName ? doctorTitle : '',
      providerType: doc.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR,
      specialization: String(doc.specialization || getProviderCategoryLabel(doc.providerType)).toUpperCase(),
      clinicName: isCentre ? '' : clinicName,
      city: String(doc.clinicDetails?.address?.city || '').trim(),
      state: String(doc.clinicDetails?.address?.state || '').trim(),
      address: formatClinicAddress(doc.clinicDetails) || 'Address not available',
      phone: doc.phone || '',
      profileImage: doc.profileImage || '',
      isVerified: doc.status === APPROVAL_STATUS.APPROVED,
      source: 'registered',
    };
  });

  const mappedGeneralPractitioners = generalPractitioners.map((gp) => {
    const fullName = [gp.firstName, gp.lastName].filter(Boolean).join(' ').trim();
    const doctorTitle = fullName
      ? (fullName.toLowerCase().startsWith('dr.') ? fullName : `Dr. ${fullName}`)
      : 'Doctor';

    return {
      _id: `gp-${gp._id}`,
      name: doctorTitle,
      subName: '',
      providerType: 'general_practitioner',
      specialization: String(gp.profession || gp.degree || 'GENERAL PRACTITIONER').toUpperCase(),
      clinicName: gp.degree && gp.profession ? String(gp.degree).trim() : '',
      city: String(gp.address?.city || '').trim(),
      state: String(gp.address?.state || '').trim(),
      address: formatClinicAddress({ address: gp.address }) || 'Address not available',
      phone: gp.phone || '',
      profileImage: gp.profileImage || '',
      isVerified: true,
      source: 'general_practitioner',
    };
  });

  const mappedDirectory = directoryDocs.map((entry) => ({
    _id: String(entry._id),
    name: entry.name,
    subName: '',
    providerType: 'directory',
    specialization: String(entry.specialization || '').toUpperCase(),
    clinicName: entry.clinicName || '',
    address: entry.address,
    phone: entry.phone,
    profileImage: entry.profileImage || '',
    isVerified: entry.isVerified !== false,
    source: 'directory',
  }));

  let combined = [...mappedRegistered, ...mappedGeneralPractitioners, ...mappedDirectory];

  if (specialization && specialization !== 'all') {
    combined = combined.filter((d) =>
      String(d.specialization || '').toLowerCase().includes(specialization)
    );
  }

  if (search) {
    combined = combined.filter((d) =>
      [d.name, d.subName, d.specialization, d.clinicName, d.address, d.phone]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(search))
    );
  }

  return res.status(200).json({
    success: true,
    data: {
      items: combined,
      total: combined.length,
    },
  });
});

// POST /api/public/doctors-directory
exports.addDirectoryDoctor = asyncHandler(async (req, res) => {
  const { name, specialization, clinicName, address, phone } = req.body;

  if (!String(name || '').trim() || !String(specialization || '').trim() || !String(address || '').trim() || !String(phone || '').trim()) {
    return res.status(400).json({
      success: false,
      message: 'Doctor name, specialization, address, and contact number are required.',
    });
  }

  let profileImage = '';
  if (req.file) {
    const uploaded = await uploadImage(req.file, 'healway/directory-doctors', 'dir_doc');
    profileImage = uploaded.url || '';
  }

  const cleanName = String(name).trim();
  const formattedName = cleanName.toLowerCase().startsWith('dr.') ? cleanName : `Dr. ${cleanName}`;

  const created = await DoctorDirectory.create({
    name: formattedName,
    specialization: String(specialization).trim().toUpperCase(),
    clinicName: String(clinicName || '').trim(),
    address: String(address).trim(),
    phone: String(phone).trim(),
    profileImage,
    isVerified: true,
    isSample: false,
  });

  return res.status(201).json({
    success: true,
    message: 'Doctor added to directory successfully.',
    data: created,
  });
});

// GET /api/public/doctors-directory/specializations
exports.getDirectorySpecializations = asyncHandler(async (req, res) => {
  const items = await DirectorySpecialization.find({ isActive: true })
    .select('name category description symptoms')
    .sort({ name: 1 })
    .lean();

  return res.status(200).json({
    success: true,
    data: items,
  });
});

// DELETE /api/public/doctors-directory/:id
exports.deleteDirectoryDoctor = asyncHandler(async (req, res) => {
  const entry = await DoctorDirectory.findById(req.params.id);

  if (!entry) {
    return res.status(404).json({
      success: false,
      message: 'Directory doctor not found.',
    });
  }

  if (entry.profileImage) {
    try {
      await deleteFile(entry.profileImage);
    } catch (error) {
      console.error('Failed to delete directory doctor image:', error);
    }
  }

  await entry.deleteOne();

  return res.status(200).json({
    success: true,
    message: 'Directory doctor deleted successfully.',
  });
});
