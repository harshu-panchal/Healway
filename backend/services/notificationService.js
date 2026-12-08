const Notification = require('../models/Notification');
const { getIO } = require('../config/socket');
const {
  sendEmail,
  sendRoleApprovalEmail,
  sendSignupAcknowledgementEmail,
  sendPasswordResetOtpEmail,
} = require('./emailService');
const AdminSettings = require('../models/AdminSettings');
const { sendNotificationToUser } = require('../utils/pushNotificationHelper');

/**
 * Send email notification for any notification
 */
const sendNotificationEmail = async ({ userId, userType, title, message, user = null }) => {
  if (!(await isEmailNotificationsEnabled())) return null;

  try {
    let userEmail = null;
    let userName = 'User';

    // If user object is provided, use it
    if (user && user.email) {
      userEmail = user.email;
      userName = user.firstName
        ? `${user.firstName} ${user.lastName || ''}`.trim()
        : 'User';
    } else {
      // Otherwise, fetch user based on userType
      let UserModel;
      switch (userType) {
        case 'patient':
          UserModel = require('../models/GeneralPractitioner');
          break;
        case 'doctor':
          UserModel = require('../models/Doctor');
          break;
        case 'admin':
          UserModel = require('../models/Admin');
          break;
        default:
          return null;
      }

      const userData = await UserModel.findById(userId).select('email firstName lastName');
      if (!userData || !userData.email) return null;

      userEmail = userData.email;
      userName = userData.firstName
        ? `${userData.firstName} ${userData.lastName || ''}`.trim()
        : 'User';
    }

    if (!userEmail) return null;

    // Send email with notification content
    return sendEmail({
      to: userEmail,
      subject: `${title} | RefNex`,
      text: `Hello ${userName},\n\n${message}\n\nThank you,\nTeam RefNex`,
      html: `<p>Hello ${userName},</p><p>${message}</p><p>Thank you,<br/>Team RefNex</p>`,
    });
  } catch (error) {
    console.error('Error sending notification email:', error);
    return null;
  }
};

/**
 * Create and send notification
 */
const createNotification = async ({
  userId,
  userType,
  type,
  title,
  message,
  data = {},
  priority = 'medium',
  actionUrl = null,
  icon = null,
  emitSocket = true,
  sendEmail = true,
  user = null,
}) => {
  try {
    // Create notification in database
    const notification = await Notification.create({
      userId,
      userType,
      type,
      title,
      message,
      data,
      priority,
      actionUrl,
      icon,
    });

    // Send email notification if enabled
    if (sendEmail) {
      sendNotificationEmail({ userId, userType, title, message, user })
        .catch((error) => console.error('Error sending notification email:', error));
    }

    // Emit Socket.IO event if enabled
    if (emitSocket) {
      try {
        const io = getIO();
        io.to(`${userType}-${userId}`).emit('notification:new', {
          notification: notification.toObject(),
        });
      } catch (error) {
        console.error('Socket.IO error in createNotification:', error);
      }
    }

    // Send FCM push notification (fire-and-forget, non-blocking)
    sendNotificationToUser(userId, userType, {
      title,
      body: message,
      data: {
        type,
        notificationId: notification._id.toString(),
        ...(actionUrl && { link: actionUrl }),
        ...Object.fromEntries(
          Object.entries(data || {}).map(([k, v]) => [k, String(v)])
        ),
      },
      icon,
      priority,
    }).catch((err) => console.error('Push notification error (non-critical):', err));

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};








/**
 * Check if email notifications are enabled globally
 */
const isEmailNotificationsEnabled = async () => {
  try {
    const settings = await AdminSettings.findOne();
    return settings?.emailNotifications !== false;
  } catch (error) {
    console.error('Error checking email notification settings:', error);
    return true;
  }
};







/**
 * Send support ticket notification email to user
 */
const sendSupportTicketNotification = async ({ user, ticket, userType, isResponse = false }) => {
  if (!(await isEmailNotificationsEnabled())) return null;

  let userEmail = '';
  let userName = '';

  if (userType === 'patient') {
    userEmail = user?.email || '';
    userName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Patient';
  } else if (userType === 'doctor') {
    userEmail = user?.email || '';
    userName = user?.firstName ? `Dr. ${user.firstName} ${user.lastName || ''}`.trim() : 'Doctor';
  }

  if (!userEmail) return null;

  const ticketSubject = ticket.subject || 'Support Request';
  const adminNote = ticket.adminNote || '';
  const latestResponse = ticket.responses && ticket.responses.length > 0
    ? ticket.responses[ticket.responses.length - 1]
    : null;

  if (isResponse && latestResponse) {
    const responseText = adminNote
      ? `Admin Response:\n${latestResponse.message}\n\nAdmin Note:\n${adminNote}`
      : `Admin Response:\n${latestResponse.message}`;
    const responseHtml = adminNote
      ? `<div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;"><p><strong>Admin Response:</strong></p><p>${latestResponse.message}</p></div><div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 15px 0;"><p><strong>Admin Note:</strong></p><p>${adminNote}</p></div>`
      : `<div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;"><p><strong>Admin Response:</strong></p><p>${latestResponse.message}</p></div>`;

    return sendEmail({
      to: userEmail,
      subject: `Response to Your Support Ticket - ${ticketSubject} | RefNex`,
      text: `Hello ${userName},\n\nAdmin has responded to your support ticket:\n\nSubject: ${ticketSubject}\n\n${responseText}\n\nYou can view the full conversation in the app.\n\nThank you,\nTeam RefNex`,
      html: `<p>Hello ${userName},</p><p>Admin has responded to your support ticket:</p><p><strong>Subject:</strong> ${ticketSubject}</p>${responseHtml}<p>You can view the full conversation in the app.</p><p>Thank you,<br/>Team RefNex</p>`,
    });
  } else {
    const statusLabel = ticket.status === 'resolved' ? 'Resolved'
      : ticket.status === 'closed' ? 'Closed'
        : ticket.status === 'in_progress' ? 'In Progress'
          : 'Open';

    const noteText = adminNote ? `\n\nAdmin Note:\n${adminNote}` : '';
    const noteHtml = adminNote
      ? `<div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 15px 0;"><p><strong>Admin Note:</strong></p><p>${adminNote}</p></div>`
      : '';

    if (adminNote) {
      return sendEmail({
        to: userEmail,
        subject: `Support Ticket ${statusLabel} - ${ticketSubject} | RefNex`,
        text: `Hello ${userName},\n\nYour support ticket status has been updated:\n\nSubject: ${ticketSubject}\nStatus: ${statusLabel}${noteText}\n\nTicket ID: ${ticket._id || ticket.id}\n\nThank you,\nTeam RefNex`,
        html: `<p>Hello ${userName},</p><p>Your support ticket status has been updated:</p><ul><li><strong>Subject:</strong> ${ticketSubject}</li><li><strong>Status:</strong> ${statusLabel}</li><li><strong>Ticket ID:</strong> ${ticket._id || ticket.id}</li></ul>${noteHtml}<p>Thank you,<br/>Team RefNex</p>`,
      });
    } else {
      return sendEmail({
        to: userEmail,
        subject: `Support Ticket Created - ${ticketSubject} | RefNex`,
        text: `Hello ${userName},\n\nYour support ticket has been created successfully:\n\nSubject: ${ticketSubject}\nMessage: ${ticket.message || ''}\n\nTicket ID: ${ticket._id || ticket.id}\nStatus: ${ticket.status || 'Open'}\n\nWe'll get back to you soon.\n\nThank you,\nTeam RefNex`,
        html: `<p>Hello ${userName},</p><p>Your support ticket has been created successfully:</p><ul><li><strong>Subject:</strong> ${ticketSubject}</li><li><strong>Message:</strong> ${ticket.message || ''}</li><li><strong>Ticket ID:</strong> ${ticket._id || ticket.id}</li><li><strong>Status:</strong> ${ticket.status || 'Open'}</li></ul><p>We'll get back to you soon.</p><p>Thank you,<br/>Team RefNex</p>`,
      });
    }
  }
};



/**
 * Send support ticket notification email to admin
 */
const sendAdminSupportTicketNotification = async ({ admin, ticket, user, userType }) => {
  if (!(await isEmailNotificationsEnabled())) return null;
  if (!admin?.email) return null;

  let userName = '';
  if (userType === 'patient') {
    userName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Patient';
  } else if (userType === 'doctor') {
    userName = user?.firstName ? `Dr. ${user.firstName} ${user.lastName || ''}`.trim() : 'Doctor';
  }

  const ticketSubject = ticket.subject || 'Support Request';

  return sendEmail({
    to: admin.email,
    subject: `New Support Ticket from ${userName} | RefNex`,
    text: `Hello ${admin.name || 'Admin'},\n\nA new support ticket has been created:\n\nUser: ${userName} (${userType})\nSubject: ${ticketSubject}\nMessage: ${ticket.message || ''}\n\nTicket ID: ${ticket._id || ticket.id}\nPriority: ${ticket.priority || 'Medium'}\n\nPlease review and respond in the admin panel.\n\nThank you,\nTeam RefNex`,
    html: `<p>Hello ${admin.name || 'Admin'},</p><p>A new support ticket has been created:</p><ul><li><strong>User:</strong> ${userName} (${userType})</li><li><strong>Subject:</strong> ${ticketSubject}</li><li><strong>Message:</strong> ${ticket.message || ''}</li><li><strong>Ticket ID:</strong> ${ticket._id || ticket.id}</li><li><strong>Priority:</strong> ${ticket.priority || 'Medium'}</li></ul><p>Please review and respond in the admin panel.</p><p>Thank you,<br/>Team RefNex</p>`,
  });
};

/**
 * Create admin notification for support ticket
 */
const createAdminSupportTicketNotification = async ({ adminId, ticket, user, userType }) => {
  let userName = '';
  let userTypeLabel = '';

  if (userType === 'patient') {
    userName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Patient';
    userTypeLabel = 'Patient';
  } else if (userType === 'doctor') {
    userName = user?.firstName ? `Dr. ${user.firstName} ${user.lastName || ''}`.trim() : 'Doctor';
    userTypeLabel = 'Doctor';
  }

  const ticketSubject = ticket.subject || 'Support Request';
  const title = 'New Support Ticket';
  const message = `New support ticket from ${userTypeLabel} ${userName}: ${ticketSubject}`;

  return createNotification({
    userId: adminId,
    userType: 'admin',
    type: 'support',
    title,
    message,
    data: {
      ticketId: ticket._id || ticket.id,
      userId: user?._id || user?.id,
      userType,
      userName,
      userTypeLabel,
      subject: ticketSubject,
      priority: ticket.priority || 'medium',
      message: ticket.message || '',
    },
    priority: ticket.priority === 'high' || ticket.priority === 'urgent' ? 'high' : 'medium',
    actionUrl: '/admin/support',
    icon: 'support',
    sendEmail: false,
    emitSocket: true,
  });
};

/**
 * Create support ticket notification (in-app)
 */
const createSupportTicketNotification = async ({ userId, userType, ticket, eventType }) => {
  let title, message, actionUrl;

  const ticketSubject = ticket.subject || 'Support Request';
  const modulePath = userType === 'patient' ? 'patient' : 'doctor';
  const adminNote = ticket.adminNote || '';

  switch (eventType) {
    case 'created':
      title = 'Support Ticket Created';
      message = `Your support ticket "${ticketSubject}" has been created successfully.`;
      actionUrl = `/${modulePath}/support`;
      break;
    case 'responded':
      title = 'Response Received';
      message = adminNote
        ? `Admin has responded to your support ticket "${ticketSubject}". Note: ${adminNote}`
        : `Admin has responded to your support ticket "${ticketSubject}".`;
      actionUrl = `/${modulePath}/support`;
      break;
    case 'status_updated':
      const statusLabel = ticket.status === 'resolved' ? 'Resolved'
        : ticket.status === 'closed' ? 'Closed'
          : ticket.status === 'in_progress' ? 'In Progress'
            : 'Updated';
      title = `Ticket ${statusLabel}`;
      message = adminNote
        ? `Your support ticket "${ticketSubject}" has been ${statusLabel.toLowerCase()}. Admin Note: ${adminNote}`
        : `Your support ticket "${ticketSubject}" has been ${statusLabel.toLowerCase()}.`;
      actionUrl = `/${modulePath}/support`;
      break;
    default:
      title = 'Support Ticket Update';
      message = adminNote
        ? `Your support ticket "${ticketSubject}" has been updated. Admin Note: ${adminNote}`
        : `Your support ticket "${ticketSubject}" has been updated.`;
      actionUrl = `/${modulePath}/support`;
  }

  return createNotification({
    userId,
    userType,
    type: 'support',
    title,
    message,
    data: {
      ticketId: ticket._id || ticket.id,
      ticketSubject,
      eventType,
    },
    priority: ticket.priority === 'urgent' ? 'urgent' : ticket.priority === 'high' ? 'high' : 'medium',
    actionUrl,
    icon: 'support',
  });
};

/**
 * Notify all active admins (in-app, Socket.IO, and FCM push)
 */
const notifyAllAdmins = async ({
  type = 'system',
  title,
  message,
  data = {},
  priority = 'medium',
  actionUrl = null,
  icon = null,
  sendEmail = false,
}) => {
  try {
    const Admin = require('../models/Admin');
    const admins = await Admin.find({ isActive: true }).select('_id').lean();
    if (!admins.length) return [];

    return Promise.allSettled(
      admins.map((admin) =>
        createNotification({
          userId: admin._id,
          userType: 'admin',
          type,
          title,
          message,
          data,
          priority,
          actionUrl,
          icon,
          sendEmail,
          emitSocket: true,
        })
      )
    );
  } catch (error) {
    console.error('Error notifying admins:', error);
    return [];
  }
};

module.exports = {
  createNotification,
  notifyAllAdmins,
  sendNotificationEmail,
  sendEmail,
  sendRoleApprovalEmail,
  sendSignupAcknowledgementEmail,
  sendPasswordResetOtpEmail,
  sendSupportTicketNotification,
  sendAdminSupportTicketNotification,
  createSupportTicketNotification,
  createAdminSupportTicketNotification,
};
