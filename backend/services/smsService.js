const axios = require('axios');

const formatPhoneNumber = (phone) => {
  if (!phone) return null;

  let cleaned = String(phone).replace(/\D/g, '');

  if (cleaned.startsWith('0') && cleaned.length > 10) {
    cleaned = cleaned.replace(/^0+/, '');
  }

  if (cleaned.startsWith('91') && cleaned.length >= 12) {
    return cleaned;
  }

  if (cleaned.length === 10) {
    return `91${cleaned}`;
  }

  return cleaned || null;
};

const sendSmsRequest = async ({ apiUrl, params }) => {
  const response = await axios.get(apiUrl, {
    params,
    timeout: Number(process.env.SMS_INDIA_HUB_TIMEOUT_MS) || 10000,
    headers: {
      Accept: 'application/json, text/plain, */*',
    },
  });

  const data = response.data;

  if (data && data.ErrorCode === '000') {
    console.log('SMS SENT SUCCESS:', data);
    return {
      success: true,
      provider: 'SMS_INDIA',
      data,
    };
  }

  throw new Error(`SMS India Hub error: ${JSON.stringify(data)}`);
};

const sendMobileOtp = async ({ phone, otp }) => {
  const smsProvider = (process.env.SMS_PROVIDER || 'SMS_INDIA').toUpperCase();
  const {
    SMS_INDIA_HUB_API_KEY: apiKey,
    SMS_INDIA_HUB_SENDER_ID: senderId,
    SMS_INDIA_HUB_DLT_TEMPLATE_ID: templateId,
    SMS_INDIA_HUB_PEID: peid,
  } = process.env;

  if (smsProvider !== 'SMS_INDIA') {
    throw new Error(`Unsupported SMS provider: ${smsProvider}. Set SMS_PROVIDER=SMS_INDIA.`);
  }

  // DLT (India) rejects any SMS without sender, entity and template IDs.
  const missing = Object.entries({
    SMS_INDIA_HUB_API_KEY: apiKey,
    SMS_INDIA_HUB_SENDER_ID: senderId,
    SMS_INDIA_HUB_DLT_TEMPLATE_ID: templateId,
    SMS_INDIA_HUB_PEID: peid,
  }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    throw new Error(`SMS India Hub is not configured: set ${missing.join(', ')}`);
  }

  const formattedPhone = formatPhoneNumber(phone);
  if (!formattedPhone) {
    throw new Error('Invalid phone number');
  }

  // The legacy pushsms.aspx endpoint rejects DLT templates ("Invalid template text"); api/mt accepts them.
  const apiUrl = process.env.SMS_INDIA_HUB_BASE_URL || 'http://cloud.smsindiahub.in/api/mt/SendSMS';
  // Must match the DLT-approved template text character for character (incl. the trailing sender ID),
  // otherwise SMS India Hub answers 006 "Invalid template text". Template: "App Login".
  const message = `Welcome to Healway, powered by SMSINDIAHUB. Your OTP for registration ${otp}. This OTP is valid for 10 minutes. Please do not share it with anyone.${senderId}`;

  return sendSmsRequest({
    apiUrl,
    params: {
      APIKey: apiKey,
      senderid: senderId,
      channel: 'Trans',
      DCS: 0,
      flashsms: 0,
      number: formattedPhone,
      text: message,
      route: 0,
      DLTTemplateId: templateId,
      PEID: peid,
    },
  });
};

module.exports = {
  sendMobileOtp,
  formatPhoneNumber,
};
