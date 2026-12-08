// Profile fields a provider must fill before submitting for, or receiving, approval
const toOptionalNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const hasCompleteEducation = (education = []) =>
  Array.isArray(education) &&
  education.some((item) => isNonEmptyString(item?.institution) && isNonEmptyString(item?.degree) && item?.year);

const getDoctorApprovalMissingFields = (doctor) => {
  const missing = [];
  const address = doctor?.clinicDetails?.address || {};

  if (!isNonEmptyString(doctor?.firstName)) missing.push('firstName');
  if (!isNonEmptyString(doctor?.lastName)) missing.push('lastName');
  if (!isNonEmptyString(doctor?.email)) missing.push('email');
  if (!isNonEmptyString(doctor?.phone)) missing.push('phone');
  if (!isNonEmptyString(doctor?.gender)) missing.push('gender');
  if (!isNonEmptyString(doctor?.specialization)) missing.push('specialization');
  if (!isNonEmptyString(doctor?.licenseNumber)) missing.push('licenseNumber');
  if (toOptionalNumber(doctor?.experienceYears) === undefined) missing.push('experienceYears');
  if (!isNonEmptyString(doctor?.qualification)) missing.push('qualification');
  if (!isNonEmptyString(doctor?.bio)) missing.push('bio');
  const hasFee = toOptionalNumber(doctor?.consultationFee) !== undefined || 
                 toOptionalNumber(doctor?.fees?.inPerson?.original) !== undefined || 
                 toOptionalNumber(doctor?.fees?.voiceCall?.original) !== undefined || 
                 toOptionalNumber(doctor?.fees?.videoCall?.original) !== undefined;
  if (!hasFee) missing.push('consultationFee');
  if (!Array.isArray(doctor?.languages) || doctor.languages.length === 0) missing.push('languages');
  if (!Array.isArray(doctor?.services) || doctor.services.length === 0) missing.push('services');
  if (!Array.isArray(doctor?.consultationModes) || doctor.consultationModes.length === 0) missing.push('consultationModes');
  if (!hasCompleteEducation(doctor?.education)) missing.push('education');
  if (!isNonEmptyString(doctor?.clinicDetails?.name)) missing.push('clinicName');
  if (!isNonEmptyString(address?.line1)) missing.push('clinicAddress.line1');
  if (!isNonEmptyString(address?.city)) missing.push('clinicAddress.city');
  if (!isNonEmptyString(address?.state)) missing.push('clinicAddress.state');
  if (!isNonEmptyString(address?.postalCode)) missing.push('clinicAddress.postalCode');
  if (!isNonEmptyString(address?.country)) missing.push('clinicAddress.country');
  if (!Array.isArray(doctor?.documents) || doctor.documents.length === 0) missing.push('documents');
  if (!Array.isArray(doctor?.clinicDetails?.images) || doctor.clinicDetails.images.length === 0) missing.push('clinicImages');

  return missing;
};

module.exports = { getDoctorApprovalMissingFields };
