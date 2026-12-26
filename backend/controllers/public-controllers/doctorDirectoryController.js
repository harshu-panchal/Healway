const asyncHandler = require('../../middleware/asyncHandler');
const DoctorDirectory = require('../../models/DoctorDirectory');
const Doctor = require('../../models/Doctor');
const { APPROVAL_STATUS, PROVIDER_TYPES } = require('../../utils/constants');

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

  const [directoryDocs, registeredDoctors] = await Promise.all([
    DoctorDirectory.find({ isSample: { $ne: true } }).sort({ createdAt: -1 }).lean(),
    Doctor.find({ status: APPROVAL_STATUS.APPROVED, isActive: true })
      .select('firstName lastName providerType specialization clinicDetails phone')
      .sort({ sortOrder: 1, createdAt: -1 })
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
      address: formatClinicAddress(doc.clinicDetails) || 'Address not available',
      phone: doc.phone || '',
      isVerified: true,
      source: 'registered',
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
    isVerified: entry.isVerified !== false,
    source: 'directory',
  }));

  let combined = [...mappedRegistered, ...mappedDirectory];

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

  const cleanName = String(name).trim();
  const formattedName = cleanName.toLowerCase().startsWith('dr.') ? cleanName : `Dr. ${cleanName}`;

  const created = await DoctorDirectory.create({
    name: formattedName,
    specialization: String(specialization).trim().toUpperCase(),
    clinicName: String(clinicName || '').trim(),
    address: String(address).trim(),
    phone: String(phone).trim(),
    isVerified: true,
    isSample: false,
  });

  return res.status(201).json({
    success: true,
    message: 'Doctor added to directory successfully.',
    data: created,
  });
});
