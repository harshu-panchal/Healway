const nodemailer = require('nodemailer');
const { APPROVAL_STATUS, OTP_CONFIG } = require('../utils/constants');

let cachedTransporter;

const ensureTransporter = () => {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS) {
    console.warn('Email credentials are not fully configured. Emails will not be sent.');
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: Number(EMAIL_PORT),
    secure: Number(EMAIL_PORT) === 465,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });

  return cachedTransporter;
};

const sendEmail = async ({ to, subject, text, html }, retries = 3) => {
  const transporter = ensureTransporter();

  if (!transporter) {
    console.warn(`Skipping email to ${to}: transporter not configured.`);
    return null;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to,
    subject,
    text,
    html,
  };

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await transporter.sendMail(mailOptions);
    } catch (error) {
      const isRateLimitError =
        error.message?.includes('Too many login attempts') ||
        error.message?.includes('454') ||
        error.responseCode === 454 ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ECONNRESET';

      if (isRateLimitError && attempt < retries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        console.warn(
          `Email rate limited (attempt ${attempt}/${retries}). Retrying in ${delay}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      if (attempt === retries || !isRateLimitError) {
        const isTestEnv = process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development';
        if (isRateLimitError && isTestEnv) {
          console.warn(
            `Failed to send email to ${to}: Rate limit exceeded. Email functionality working but Gmail is rate limiting.`
          );
        } else {
          console.error(
            `Failed to send email to ${to}: ${error.message || error}`
          );
        }
      }
    }
  }

  return null;
};

const formatRoleName = (role) => role.charAt(0).toUpperCase() + role.slice(1);

const sendRoleApprovalEmail = async ({ role, email, status, reason, adminName, doctorName, specialization, approvedAt }) => {
  const readableRole = formatRoleName(role);

  if (status === APPROVAL_STATUS.APPROVED) {
    if (role === 'doctor' && doctorName) {
      const adminNameText = adminName ? ` by ${adminName}` : '';
      const approvedDateText = approvedAt
        ? new Date(approvedAt).toLocaleDateString('en-IN', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
        : new Date().toLocaleDateString('en-IN', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
      const specializationText = specialization ? ` (${specialization})` : '';

      const text = `Hello Dr. ${doctorName},\n\nYour registration with RefNex has been approved${adminNameText}.\n\nAccount Details:\n- Name: Dr. ${doctorName}${specializationText}\n- Approval Date: ${approvedDateText}\n- Approved By: ${adminName || 'Admin'}\n\nYou can now sign in using your credentials and start providing services to patients.\n\nThank you,\nTeam RefNex`;

      const html = `<p>Hello Dr. ${doctorName},</p><p>Your registration with <strong>RefNex</strong> has been approved${adminNameText ? ` by <strong>${adminName}</strong>` : ''}.</p><ul><li><strong>Name:</strong> Dr. ${doctorName}${specializationText}</li><li><strong>Approval Date:</strong> ${approvedDateText}</li><li><strong>Approved By:</strong> ${adminName || 'Admin'}</li></ul><p>You can now sign in using your credentials and start providing services to patients.</p><p>Thank you,<br/>Team RefNex</p>`;

      return sendEmail({
        to: email,
        subject: `Doctor account approved${adminNameText} | RefNex`,
        text,
        html,
      });
    }

    return sendEmail({
      to: email,
      subject: `${readableRole} account approved | RefNex`,
      text: `Hello ${readableRole},\n\nYour registration with RefNex has been approved. You can now sign in using your credentials.\n\nThank you,\nTeam RefNex`,
      html: `<p>Hello ${readableRole},</p><p>Your registration with <strong>RefNex</strong> has been approved. You can now sign in using your credentials.</p><p>Thank you,<br/>Team RefNex</p>`,
    });
  }

  if (status === APPROVAL_STATUS.REJECTED) {
    return sendEmail({
      to: email,
      subject: `${readableRole} account update | RefNex`,
      text: `Hello ${readableRole},\n\nYour registration could not be approved at this time.${reason ? ` Reason: ${reason}.` : ''}\nPlease contact support if you need more information.\n\nRegards,\nTeam RefNex`,
      html: `<p>Hello ${readableRole},</p><p>Your registration could not be approved at this time.${reason ? ` Reason: <strong>${reason}</strong>.` : ''
        }</p><p>Please contact support if you need more information.</p><p>Regards,<br/>Team RefNex</p>`,
    });
  }

  return null;
};

const sendSignupAcknowledgementEmail = async ({ role, email, name }) => {
  const readableRole = formatRoleName(role);

  return sendEmail({
    to: email,
    subject: `${readableRole} signup received | RefNex`,
    text: `Hello ${name || readableRole},\n\nWe have received your registration for RefNex as a ${readableRole}. Our admin team will review your details and notify you once approved.\n\nThank you,\nTeam RefNex`,
    html: `<p>Hello ${name || readableRole},</p><p>We have received your registration for <strong>RefNex</strong> as a ${readableRole}. Our admin team will review your details and notify you once approved.</p><p>Thank you,<br/>Team RefNex</p>`,
  });
};

const sendAdminPendingApprovalEmail = async ({ email, role, entity }) => {
  const readableRole = formatRoleName(role);
  const name = entity?.firstName
    ? `${entity.firstName} ${entity.lastName || ''}`.trim()
    : entity?.name || 'New applicant';

  const details = [
    entity?.email && `Email: ${entity.email}`,
    entity?.phone && `Phone: ${entity.phone}`,
    entity?.licenseNumber && `License: ${entity.licenseNumber}`,
  ]
    .filter(Boolean)
    .join('\n');

  const text = `Hello Admin,

A new ${readableRole} registration requires approval.

Name: ${name}
${details ? `${details}
` : ''}
Please review and take action in the admin panel.

Thank you,
RefNex Platform`;

  const html = `<p>Hello Admin,</p><p>A new <strong>${readableRole}</strong> registration requires approval.</p><ul>${name ? `<li><strong>Name:</strong> ${name}</li>` : ''
    }${entity?.email ? `<li><strong>Email:</strong> ${entity.email}</li>` : ''
    }${entity?.phone ? `<li><strong>Phone:</strong> ${entity.phone}</li>` : ''
    }${entity?.licenseNumber ? `<li><strong>License:</strong> ${entity.licenseNumber}</li>` : ''
    }</ul><p>Please review and take action in the admin panel.</p><p>Thank you,<br/>RefNex Platform</p>`;

  return sendEmail({
    to: email,
    subject: `New ${readableRole} registration pending approval`,
    text,
    html,
  });
};

const sendLoginOtpEmail = async ({ role, email, otp, name, registeringAs }) => {
  const isSupportingPartner = role === 'patient' && registeringAs && registeringAs !== 'doctor';
  const roleLabel =
    role === 'doctor'
      ? 'Consultant Doctor'
      : isSupportingPartner
        ? 'Supporting Partner'
        : 'Referring Doctor';

  const cleanName = String(name || '').trim();
  const greetingName = cleanName
    ? (isSupportingPartner || /^dr\.?\s/i.test(cleanName) ? cleanName : `Dr. ${cleanName}`)
    : roleLabel;

  const transporter = ensureTransporter();

  if (!transporter) {
    const error = new Error('Email service is not configured on the server.');
    error.status = 500;
    throw error;
  }

  const expiryMinutes = OTP_CONFIG.OTP_EXPIRY_MINUTES;
  const fromAddress = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  const text = [
    `Hello ${greetingName},`,
    '',
    `Your RefNex ${roleLabel} sign-in verification code is: ${otp}`,
    '',
    `This code is valid for ${expiryMinutes} minutes. Do not share this code with anyone.`,
    'If you did not request to sign in, you can safely ignore this email.',
    '',
    'Regards,',
    'RefNex Support Team',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;background:#0f172a;color:#ffffff;font-size:18px;font-weight:700;">RefNex</td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px;font-size:15px;">Hello ${greetingName},</p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#475569;">Use the verification code below to sign in to your <strong>RefNex ${roleLabel}</strong> account:</p>
        <div style="margin:0 0 18px;padding:14px 20px;background:#f1f5f9;border-radius:8px;text-align:center;">
          <span style="font-size:26px;font-weight:700;letter-spacing:6px;color:#0f172a;">${otp}</span>
        </div>
        <p style="margin:0 0 8px;font-size:13px;color:#64748b;">This code expires in ${expiryMinutes} minutes. Please do not share it with anyone.</p>
        <p style="margin:0 0 20px;font-size:13px;color:#64748b;">If you did not request this sign-in code, you can safely ignore this email.</p>
        <p style="margin:0;font-size:14px;color:#334155;">Regards,<br/><strong>RefNex Support Team</strong></p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    return await transporter.sendMail({
      from: fromAddress,
      replyTo: process.env.EMAIL_USER,
      to: email,
      subject: `RefNex Sign-In Verification Code (${otp})`,
      text,
      html,
    });
  } catch (err) {
    console.error(`Failed to send login OTP email to ${email}:`, err.message || err);
    const detail = process.env.NODE_ENV === 'development' && err?.message ? ` (${err.message})` : '';
    const error = new Error(`Failed to send login OTP email${detail}. Please try again or use another login method.`);
    error.status = 502;
    throw error;
  }
};

const sendPasswordResetOtpEmail = async ({ role, email, otp }) => {
  const readableRole = formatRoleName(role);

  return sendEmail({
    to: email,
    subject: `Password reset OTP for ${readableRole} account | RefNex`,
    text: `Hello ${readableRole},\n\nUse the following OTP to reset your RefNex password: ${otp}.\nThis OTP will expire in ${OTP_CONFIG.OTP_EXPIRY_MINUTES} minutes.\n\nIf you did not request this, please contact support immediately.\n\nThank you,\nTeam RefNex`,
    html: `<p>Hello ${readableRole},</p><p>Use the following OTP to reset your <strong>RefNex</strong> password: <strong>${otp}</strong>.</p><p>This OTP will expire in ${OTP_CONFIG.OTP_EXPIRY_MINUTES
      } minutes.</p><p>If you did not request this, please contact support immediately.</p><p>Thank you,<br/>Team RefNex</p>`,
  });
};




const sendAdminPatientRequestEmail = async ({ admin, request, patient }) => {
  if (!admin?.email) return null;

  const patientName = patient?.firstName ? `${patient.firstName} ${patient.lastName || ''}`.trim() : 'Patient';
  const patientEmail = patient?.email || 'N/A';
  const patientPhone = patient?.phone || request?.patientPhone || 'N/A';
  const requestTypeLabel = 'Request';
  const requestId = request?._id || request?.id;
  const patientAddress = request?.patientAddress || patient?.address || {};
  const addressText = patientAddress ?
    `${patientAddress.line1 || ''}${patientAddress.line2 ? `, ${patientAddress.line2}` : ''}${patientAddress.city ? `, ${patientAddress.city}` : ''}${patientAddress.state ? `, ${patientAddress.state}` : ''}${patientAddress.postalCode ? ` - ${patientAddress.postalCode}` : ''}`.replace(/^,\s*|,\s*$/g, '') || 'N/A' : 'N/A';

  const text = `Hello ${admin.name || 'Admin'},

A new patient request has been submitted:

Patient Name: ${patientName}
Patient Email: ${patientEmail}
Patient Phone: ${patientPhone}
Request Type: ${requestTypeLabel}
Patient Address: ${addressText}
Request ID: ${requestId}
Request Date: ${request?.createdAt ? new Date(request.createdAt).toLocaleString('en-IN') : 'N/A'}

Please review and respond to this request in the admin panel.

Thank you,
RefNex Platform`;

  const html = `<p>Hello ${admin.name || 'Admin'},</p>
<p>A new <strong>patient request</strong> has been submitted:</p>
<ul>
  <li><strong>Patient Name:</strong> ${patientName}</li>
  <li><strong>Patient Email:</strong> ${patientEmail}</li>
  <li><strong>Patient Phone:</strong> ${patientPhone}</li>
  <li><strong>Request Type:</strong> ${requestTypeLabel}</li>
  <li><strong>Patient Address:</strong> ${addressText}</li>
  <li><strong>Request ID:</strong> ${requestId}</li>
  <li><strong>Request Date:</strong> ${request?.createdAt ? new Date(request.createdAt).toLocaleString('en-IN') : 'N/A'}</li>
</ul>
<p>Please review and respond to this request in the admin panel.</p>
<p>Thank you,<br/>RefNex Platform</p>`;

  return sendEmail({
    to: admin.email,
    subject: `New Patient Request from ${patientName} | RefNex`,
    text,
    html,
  });
};

module.exports = {
  sendEmail,
  sendRoleApprovalEmail,
  sendSignupAcknowledgementEmail,
  sendAdminPendingApprovalEmail,
  sendLoginOtpEmail,
  sendPasswordResetOtpEmail,
  sendAdminPatientRequestEmail,
};
