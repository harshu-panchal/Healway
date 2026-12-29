const asyncHandler = require('../../middleware/asyncHandler');
const Patient = require('../../models/GeneralPractitioner');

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

/**
 * Helper to build basic pagination options
 */
const buildPagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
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

// GET /api/admin/users
exports.getUsers = asyncHandler(async (req, res) => {
  const { status, sortBy, sortOrder, accountType, registeringAs } = req.query;
  const { page, limit, skip } = buildPagination(req);

  const filter = {};

  if (accountType === 'supporting_partner') {
    filter.registeringAs = { $ne: 'doctor' };
  } else if (accountType === 'referring_doctor') {
    filter.$or = [
      { registeringAs: 'doctor' },
      { registeringAs: { $exists: false } },
      { registeringAs: null },
    ];
  }

  if (registeringAs && registeringAs !== 'all') {
    filter.registeringAs = registeringAs;
  }

  // Map status filter
  if (status && status !== 'all') {
    if (status === 'active') {
      filter.isActive = true;
    } else if (status === 'inactive') {
      filter.isActive = false;
    } else if (status === 'suspended') {
      // For now, we'll treat suspended as inactive
      // You can add a separate 'suspended' field to Patient model if needed
      filter.isActive = false;
    }
  }

  const searchFilter = buildSearchFilter(req.query.search, [
    'firstName',
    'lastName',
    'email',
    'phone',
  ]);

  const finalFilter = Object.keys(searchFilter).length
    ? { $and: [filter, searchFilter] }
    : filter;

  const sort = {};
  const normalizedSortBy = sortBy || 'createdAt';
  const normalizedSortOrder = sortOrder === 'asc' ? 1 : -1;
  sort[normalizedSortBy] = normalizedSortOrder;

  const [items, total] = await Promise.all([
    Patient.find(finalFilter).sort(sort).skip(skip).limit(limit).lean(),
    Patient.countDocuments(finalFilter),
  ]);

  const Referral = require('../../models/Referral');
  const counts = await Referral.aggregate([
    { $match: { referrerId: { $in: items.map((user) => user._id) } } },
    { $group: { _id: '$referrerId', count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));

  return res.status(200).json({
    success: true,
    data: {
      items: items.map(({ password, ...user }) => ({ ...user, referralCount: countById.get(String(user._id)) || 0 })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

// POST /api/admin/users
exports.createUser = asyncHandler(async (req, res) => {
  const {
    name,
    firstName,
    lastName,
    email,
    phone,
    password,
    dateOfBirth,
    gender,
    bloodGroup,
    address,
    emergencyContact,
    isActive = true,
    registeringAs,
    degree,
    profession,
    referenceName,
  } = req.body;

  const resolvedName = parseName({ name, firstName, lastName });
  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
  const normalizedPhone = phone ? String(phone).trim() : '';

  if (!resolvedName.firstName || !normalizedEmail || !normalizedPhone) {
    return res.status(400).json({
      success: false,
      message: 'Required fields missing. Provide first name, email, and phone.',
    });
  }

  const [existingEmail, existingPhone] = await Promise.all([
    Patient.findOne({ email: normalizedEmail }),
    Patient.findOne({ phone: normalizedPhone }),
  ]);

  if (existingEmail) {
    return res.status(400).json({
      success: false,
      message: 'Email already registered.',
    });
  }

  if (existingPhone) {
    return res.status(400).json({
      success: false,
      message: 'Phone number already registered.',
    });
  }

  const patient = await Patient.create({
    firstName: resolvedName.firstName,
    lastName: resolvedName.lastName || '',
    email: normalizedEmail,
    phone: normalizedPhone,
    password, // Hash will be handled by pre-save middleware in Patient model
    dateOfBirth: dateOfBirth || undefined,
    gender: gender || undefined,
    bloodGroup: bloodGroup || undefined,
    address: address || undefined,
    emergencyContact: emergencyContact || undefined,
    isActive: Boolean(isActive),
    registeringAs: registeringAs || undefined,
    degree,
    profession,
    referenceName: referenceName ? String(referenceName).trim() : undefined,
  });

  return res.status(201).json({
    success: true,
    message: 'Patient created successfully.',
    data: patient,
  });
});

// PATCH /api/admin/users/:id
exports.updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    firstName,
    lastName,
    email,
    phone,
    password,
    dateOfBirth,
    gender,
    bloodGroup,
    address,
    emergencyContact,
    isActive,
    registeringAs,
    degree,
    profession,
    referenceName,
  } = req.body;

  const user = await Patient.findById(id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found.',
    });
  }

  // Update name/email/phone if provided
  if (firstName) user.firstName = firstName.trim();
  if (lastName !== undefined) user.lastName = lastName.trim();
  
  if (email && email.toLowerCase() !== user.email) {
    const existingEmail = await Patient.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use by another user.',
      });
    }
    user.email = email.toLowerCase();
  }

  if (phone && phone !== user.phone) {
    const existingPhone = await Patient.findOne({ phone });
    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number already in use by another user.',
      });
    }
    user.phone = phone;
  }

  // Update password if provided
  if (password) user.password = password;

  // Update other fields
  if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth || undefined;
  if (gender !== undefined) user.gender = gender || undefined;
  if (bloodGroup !== undefined) user.bloodGroup = bloodGroup || undefined;
  if (address !== undefined) user.address = address || undefined;
  if (emergencyContact !== undefined) user.emergencyContact = emergencyContact || undefined;
  if (isActive !== undefined) user.isActive = Boolean(isActive);
  if (registeringAs) user.registeringAs = registeringAs;
  if (degree !== undefined) user.degree = degree;
  if (profession !== undefined) user.profession = profession;
  if (referenceName !== undefined) user.referenceName = referenceName ? String(referenceName).trim() : '';

  await user.save();

  return res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: user,
  });
});

// GET /api/admin/users/:id
exports.getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await Patient.findById(id).lean();
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found.',
    });
  }

  return res.status(200).json({
    success: true,
    data: user,
  });
});

// PATCH /api/admin/users/:id/status
exports.updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status || !['active', 'inactive', 'suspended'].includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid status. Must be one of: active, inactive, suspended',
    });
  }

  const user = await Patient.findById(id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found.',
    });
  }

  // Map status to isActive field
  // For suspended, you might want to add a separate field in the future
  if (status === 'active') {
    user.isActive = true;
  } else {
    user.isActive = false;
  }

  await user.save();

  return res.status(200).json({
    success: true,
    message: 'User status updated successfully.',
    data: user,
  });
});

// DELETE /api/admin/users/:id
exports.deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await Patient.findById(id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found.',
    });
  }

  await Patient.findByIdAndDelete(id);

  return res.status(200).json({
    success: true,
    message: 'User deleted successfully.',
  });
});

