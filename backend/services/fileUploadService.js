const fs = require('fs/promises');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// All uploaded files are stored on this server, inside backend/uploads
const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

// Public address of this API, used to build file links saved in the database
const getPublicBaseUrl = () =>
  (process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, '');

// Folder / usage hints passed by callers (kept so call sites stay readable)
const STANDARDS = {
  PROFILE_IMAGE: null,
  SIGNATURE: null,
  DOCUMENT_IMAGE: null,
  SPECIALTY_ICON: null,
  PUBLIC_PRESET: null,
};

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'audio/webm': '.webm',
  'video/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
};

// Detect common types from the file contents (base64 uploads have no reliable type)
const sniffExtension = (buffer) => {
  const hex = buffer.subarray(0, 4).toString('hex');
  if (hex.startsWith('ffd8ff')) return '.jpg';
  if (hex === '89504e47') return '.png';
  if (hex === '47494638') return '.gif';
  if (hex === '25504446') return '.pdf';
  if (buffer.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return '';
};

// The extension is never taken from the user's file name, so scripts / HTML cannot be served
const getExtension = (buffer, mimetype) =>
  sniffExtension(buffer) || MIME_EXTENSIONS[String(mimetype || '').split(';')[0]] || '.bin';

const sanitizeSegment = (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, '');

/**
 * Write a buffer into the uploads folder
 * @param {Buffer} buffer - File contents
 * @param {String} folder - Sub folder, e.g. 'healway/clinics' -> uploads/clinics
 * @param {Object} options - Optional { prefix, mimetype }
 * @returns {Promise<{url: string, publicId: string, bytes: number, format: string}>}
 */
const saveBuffer = async (buffer, folder = 'temporary', { prefix = '', mimetype } = {}) => {
  if (!buffer?.length) throw new Error('No file data provided');

  const segments = String(folder)
    .replace(/^(healway|refnex)\//, '')
    .split('/')
    .map(sanitizeSegment)
    .filter(Boolean);
  const extension = getExtension(buffer, mimetype);
  const name = [sanitizeSegment(prefix), Date.now(), uuidv4()].filter(Boolean).join('_') + extension;
  const publicId = [...segments, name].join('/');

  await fs.mkdir(path.join(UPLOAD_ROOT, ...segments), { recursive: true });
  await fs.writeFile(path.join(UPLOAD_ROOT, ...segments, name), buffer);

  return {
    url: `${getPublicBaseUrl()}/uploads/${publicId}`,
    publicId,
    bytes: buffer.length,
    format: extension.slice(1),
  };
};

/**
 * Save a multer file object
 */
const uploadFile = async (file, folder = 'temporary', prefix = '') => {
  if (!file) {
    throw new Error('No file provided');
  }

  try {
    const result = await saveBuffer(file.buffer, folder, { prefix, mimetype: file.mimetype });
    return {
      success: true,
      url: result.url,
      path: result.publicId,
      publicId: result.publicId,
      fileName: path.basename(result.publicId),
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: result.bytes,
      folder,
      format: result.format,
    };
  } catch (error) {
    console.error('File upload error:', error);
    throw new Error(`Failed to upload file: ${error.message}`);
  }
};

/**
 * Standardized Profile Image Upload
 */
const uploadProfileImage = async (file, userId, userType = 'user') => {
  if (!file) throw new Error('No image file provided');
  const folder = `healway/profiles/${userType}`;
  return uploadFile(file, folder, `profile_${userId}`, STANDARDS.PROFILE_IMAGE);
};

/**
 * Standardized Signature Upload
 */
const uploadSignature = async (file, doctorId) => {
  if (!file) throw new Error('No signature file provided');
  const folder = 'healway/doctors/signatures';
  return uploadFile(file, folder, `sig_${doctorId}`, STANDARDS.SIGNATURE);
};

/**
 * Standardized Document Upload (Image or PDF)
 */
const uploadDocument = async (file, folder = 'healway/documents', prefix = '') => {
  if (!file) throw new Error('No document provided');

  return uploadFile(file, folder, prefix);
};

/**
 * Legacy support / Generic image upload (with default optimization)
 */
const uploadImage = async (file, folder = 'healway/images', prefix = '') => {
  return uploadFile(file, folder, prefix, STANDARDS.PUBLIC_PRESET);
};

/**
 * Standardized PDF Upload
 */
const uploadPDF = async (file, folder = 'healway/documents', prefix = '') => {
  if (file.mimetype !== 'application/pdf') {
    throw new Error('Invalid file format. Only PDF files are allowed.');
  }
  return uploadFile(file, folder, prefix);
};

/**
 * Upload from buffer (e.g., generated PDFs or base64)
 */
const uploadFromBuffer = async (buffer, originalName, mimetype, folder = 'healway/temporary', prefix = '', standard = null) => {
  const file = { buffer, originalname: originalName, mimetype };
  return uploadFile(file, folder, prefix, standard);
};

// Accepts a full file URL, '/uploads/...' or a path relative to the uploads folder
const deleteFile = async (filePathOrUrl) => {
  if (!filePathOrUrl) throw new Error('File path is required');

  const value = String(filePathOrUrl).split('?')[0];
  const marker = value.indexOf('/uploads/');
  if (marker === -1 && /^https?:\/\//.test(value)) {
    return { success: true, message: 'External file skipped' };
  }

  const relative = marker === -1 ? value : value.slice(marker + '/uploads/'.length);
  const target = path.resolve(UPLOAD_ROOT, relative.replace(/^\/+/, ''));
  if (!target.startsWith(UPLOAD_ROOT + path.sep)) {
    return { success: false, message: 'Invalid file path' };
  }

  try {
    await fs.unlink(target);
    return { success: true, message: 'ok' };
  } catch (error) {
    return { success: false, message: error.message };
  }
};

const getFileUrl = (filePath) => filePath || null;

module.exports = {
  UPLOAD_ROOT,
  STANDARDS,
  saveBuffer,
  uploadFile,
  uploadImage,
  uploadProfileImage,
  uploadSignature,
  uploadDocument,
  uploadPDF,
  uploadFromBuffer,
  deleteFile,
  getFileUrl,
};
