/**
 * BEC Placement Portal — Notification Dispatcher Service
 * 
 * Handles business logic for:
 * 1. Eligibility-aware placement drive alerts
 * 2. Application status/stage change alerts
 * 3. General placement announcements
 * 
 * CORE PRINCIPLES:
 * - Persistent MongoDB Notification is ALWAYS saved first.
 * - Email failure NEVER crashes or rolls back the notification.
 * - Idempotency: Duplicate notifications/emails are prevented.
 * - Real recipient logic preserved; safe test-recipient override supported.
 * - No credentials exposed in logs or return objects.
 */

import Notification from '../models/Notification.js';
import Student from '../models/Student.js';
import Application from '../models/Application.js';
import { sendEmail, getClientUrl } from './emailService.js';
import {
  newDriveEmail,
  statusUpdateEmail,
  announcementEmail,
} from '../templates/emailTemplates.js';
import { calculateStudentEligibility } from '../utils/eligibility.js';

const getPortalUrl = () => getClientUrl('/');


/**
 * Dispatches notifications and emails for a newly created or updated placement drive.
 * 
 * @param {object} drive — PlacementDrive document or object
 * @param {object} [options]
 * @param {string} [options.testRecipientOverride] — If specified, overrides recipient email for safe testing
 * @param {string|Array} [options.targetStudentIds] — If specified, limits to specific student ID(s)
 * @returns {Promise<{ totalEligible: number, sentCount: number, failedCount: number, skippedDuplicates: number }>}
 */
export async function dispatchDriveNotifications(drive, options = {}) {
  const driveId = String(drive._id || drive.id);
  const driveLink = `/drives/${driveId}`;

  // Query active students with valid college email
  const studentQuery = {
    accountStatus: 'ACTIVE',
    collegeEmail: { $exists: true, $ne: '' }
  };

  if (options.targetStudentIds) {
    const ids = Array.isArray(options.targetStudentIds) ? options.targetStudentIds : [options.targetStudentIds];
    studentQuery._id = { $in: ids };
  }

  const activeStudents = await Student.find(studentQuery).lean();

  let totalEligible = 0;
  let sentCount = 0;
  let failedCount = 0;
  let skippedDuplicates = 0;
  const processedNotifications = [];

  for (const student of activeStudents) {
    // 1. Evaluate eligibility using the single source of truth logic
    const { isEligible } = calculateStudentEligibility(student, drive);
    if (!isEligible) {
      continue;
    }

    totalEligible++;

    const recipientUserId = student.userId || student._id;

    // 2. Duplicate Prevention / Idempotency
    const existingNotif = await Notification.findOne({
      recipientUser: recipientUserId,
      type: 'DRIVE',
      link: driveLink
    });

    if (existingNotif && existingNotif.emailSent) {
      skippedDuplicates++;
      continue;
    }

    // 3. Save Notification to MongoDB FIRST
    let notif = existingNotif;
    if (!notif) {
      notif = await Notification.create({
        userId: recipientUserId,
        recipientUser: recipientUserId,
        recipientRole: 'STUDENT',
        title: `New Placement Drive: ${drive.companyName}`,
        message: `${drive.companyName} is hiring for ${drive.jobTitle} (${drive.packageLpa || drive.ctc || 0} LPA). Deadline: ${drive.deadline || drive.applicationDeadline || 'Check portal'}.`,
        type: 'DRIVE',
        link: driveLink,
        date: new Date().toISOString().split('T')[0],
        emailSent: false,
        emailSentAt: null,
        emailError: null,
      });
    }

    // 4. Determine recipient email (Safe override support)
    const targetEmail = options.testRecipientOverride !== undefined ?
                        options.testRecipientOverride :
                        (process.env.EMAIL_TEST_RECIPIENT_OVERRIDE || student.collegeEmail);

    if (!targetEmail || options.simulateFailure) {
      notif.emailSent = false;
      notif.emailError = options.simulateFailure ? 'Simulated SMTP delivery failure' : 'No valid email address found for student';
      await notif.save();
      failedCount++;
      continue;
    }

    // 5. Build HTML email
    const emailSubject = `New Placement Drive: ${drive.companyName}`;
    const emailHtml = newDriveEmail({
      studentName: student.fullName || 'Student',
      companyName: drive.companyName,
      jobTitle: drive.jobTitle,
      driveName: drive.jobTitle ? `${drive.companyName} (${drive.jobTitle})` : drive.companyName,
      packageLpa: drive.packageLpa || drive.ctc || 0,
      location: drive.location || 'Bengaluru',
      deadline: drive.deadline || drive.applicationDeadline || '',
      driveDate: drive.driveDate || '',
      slotLabel: drive.slotLabel || 'Standard',
      minCgpa: drive.minCgpa !== undefined ? drive.minCgpa : (drive.minimumCGPA || 0),
      maxBacklogs: drive.maxBacklogs !== undefined ? drive.maxBacklogs : (drive.maximumBacklogs || 0),
      eligibleBranches: drive.eligibleBranches || drive.eligibleDepartments || [],
      selectionProcess: drive.selectionProcess || [],
      portalUrl: getPortalUrl(),
    });

    // 6. Attempt Email Dispatch (Isolated try-catch)
    try {
      const sendResult = await sendEmail(
        targetEmail,
        emailSubject,
        emailHtml
      );

      if (sendResult.success) {
        notif.emailSent = true;
        notif.emailSentAt = new Date();
        notif.emailError = null;
        sentCount++;
      } else {
        notif.emailSent = false;
        notif.emailError = sendResult.error || 'Delivery rejected by mail server';
        failedCount++;
      }
      await notif.save();
    } catch (err) {
      notif.emailSent = false;
      notif.emailError = err.message || 'Email delivery exception';
      await notif.save();
      failedCount++;
    }

    processedNotifications.push(notif);
  }

  return {
    totalEligible,
    sentCount,
    failedCount,
    skippedDuplicates,
    notifications: processedNotifications,
  };
}

/**
 * Dispatches notification and email for an application status/stage update.
 * 
 * @param {object} application — Application document or object
 * @param {string} previousStage — Previous status/stage before change
 * @param {string} newStage — New status/stage after change
 * @param {object} [options]
 * @param {string} [options.remarks] — Officer remarks
 * @param {string} [options.updatedBy] — Name of officer
 * @param {string} [options.testRecipientOverride] — Safe test recipient override
 * @returns {Promise<{ success: boolean, skipped?: boolean, reason?: string, notification?: object }>}
 */
export async function dispatchApplicationStatusNotification(application, previousStage, newStage, options = {}) {
  const normOld = (previousStage || '').trim().toUpperCase().replace(/\s+/g, '_');
  const normNew = (newStage || '').trim().toUpperCase().replace(/\s+/g, '_');

  // 1. Determine whether status actually changed (Duplicate prevention)
  if (!normNew || normOld === normNew) {
    return { success: true, skipped: true, reason: 'Status/stage did not change' };
  }

  // 2. Identify target student record
  let student = null;
  if (application.studentId) {
    student = await Student.findById(application.studentId).lean();
  }
  if (!student && application.usn) {
    student = await Student.findOne({ $or: [{ usn: application.usn }, { USN: application.usn }] }).lean();
  }
  if (!student && application.collegeEmail) {
    student = await Student.findOne({ collegeEmail: application.collegeEmail }).lean();
  }

  if (!student) {
    return { success: false, skipped: true, reason: 'Target student record not found' };
  }

  const recipientUserId = student.userId || student._id;
  const appLink = `/applications/${application._id || application.id}`;

  // 3. Duplicate Prevention: Check if notification for this stage already sent to this student
  const existingNotif = await Notification.findOne({
    recipientUser: recipientUserId,
    type: 'STAGE_UPDATE',
    $or: [{ link: appLink }, { link: '/student/applications' }],
    message: { $regex: new RegExp(newStage.replace(/_/g, ' '), 'i') }
  });

  if (existingNotif && existingNotif.emailSent) {
    return { success: true, skipped: true, reason: 'Duplicate status notification already sent', notification: existingNotif };
  }

  // 4. Determine subject line based on stage
  let emailSubject = `Placement Application Update - ${newStage}`;
  if (normNew === 'SHORTLISTED') {
    emailSubject = 'Placement Update - You Have Been Shortlisted';
  } else if (normNew === 'SELECTED' || normNew === 'PLACED') {
    emailSubject = 'Placement Update - Selected';
  } else if (['OFFER_RECEIVED', 'OFFER_LETTER_RECEIVED', 'OFFER_LETTER'].includes(normNew)) {
    emailSubject = `Offer Letter Received - ${application.companyName || 'Placement Drive'}`;
  } else if (['REJECTED', 'NOT_SELECTED'].includes(normNew)) {
    emailSubject = 'Placement Application Update - Rejected';
  }

  const driveName = application.companyName
    ? `${application.companyName} (${application.jobTitle || 'Placement Drive'})`
    : 'Placement Drive';

  let notifMessage = `Your application status for ${application.companyName} (${application.jobTitle}) has been updated to "${newStage}".`;
  if (normNew === 'SHORTLISTED') {
    notifMessage = `You have been shortlisted for ${application.companyName} (${application.jobTitle}). Check portal for details.`;
  } else if (normNew === 'SELECTED' || normNew === 'PLACED') {
    notifMessage = `Congratulations! Your application for ${application.companyName} (${application.jobTitle}) has been selected.`;
  } else if (['OFFER_RECEIVED', 'OFFER_LETTER_RECEIVED', 'OFFER_LETTER'].includes(normNew)) {
    notifMessage = `Your offer letter from ${application.companyName} has been received by the Placement Cell.`;
  }

  // 5. Save Notification to MongoDB FIRST — strictly targeted to this student
  let notif = existingNotif;
  if (!notif) {
    notif = await Notification.create({
      userId: recipientUserId,
      recipientUser: recipientUserId,
      recipientRole: 'STUDENT',
      title: emailSubject,
      message: notifMessage,
      type: 'STAGE_UPDATE',
      link: '/student/applications',
      date: new Date().toISOString().split('T')[0],
      emailSent: false,
      emailSentAt: null,
      emailError: null,
    });
  }

  // 6. Obtain student's authoritative collegeEmail
  const targetEmail = options.testRecipientOverride !== undefined ?
                      options.testRecipientOverride :
                      (process.env.EMAIL_TEST_RECIPIENT_OVERRIDE || student.collegeEmail || student.email || application.collegeEmail);

  if (!targetEmail || options.simulateFailure) {
    notif.emailSent = false;
    notif.emailError = options.simulateFailure ? 'Simulated SMTP delivery failure' : 'No valid college email for student';
    await notif.save();
    return { success: false, notification: notif, error: notif.emailError };
  }

  // 7. Build HTML email
  const emailHtml = statusUpdateEmail({
    studentName: student.fullName || student.name || application.studentName || 'Student',
    usn: student.USN || student.usn || application.usn || '',
    companyName: application.companyName,
    jobTitle: application.jobTitle,
    driveName,
    previousStage: previousStage || 'APPLIED',
    currentStage: newStage,
    remarks: options.remarks || application.remarks || '',
    updatedBy: options.updatedBy || 'Placement Officer',
    nextSteps: options.nextSteps || '',
    portalUrl: getPortalUrl(),
  });

  // 8. Attempt Email Dispatch ONLY to target student's email (intercepted safely in TEST mode)
  try {
    const sendResult = await sendEmail(
      targetEmail,
      emailSubject,
      emailHtml
    );

    if (sendResult.success) {
      notif.emailSent = true;
      notif.emailSentAt = new Date();
      notif.emailError = null;
    } else {
      notif.emailSent = false;
      notif.emailError = sendResult.error || 'Delivery rejected by mail server';
    }
    await notif.save();
    return { success: sendResult.success, notification: notif };
  } catch (err) {
    notif.emailSent = false;
    notif.emailError = err.message || 'Email delivery exception';
    await notif.save();
    return { success: false, notification: notif, error: err.message };
  }
}

/**
 * Dispatches notification and email when an offer letter is received for a student.
 * 
 * @param {object} studentDoc — Target Student document or plain object
 * @param {object} offerDetails — Company / drive / offer info
 * @param {object} [options]
 * @returns {Promise<{ success: boolean, notification?: object, error?: string }>}
 */
export async function dispatchOfferLetterNotification(studentDoc, offerDetails, options = {}) {
  let student = studentDoc;
  if (!student || (!student.collegeEmail && !student.email)) {
    const studentId = student?._id || student?.id || student;
    student = await Student.findById(studentId).lean();
  }

  if (!student) {
    return { success: false, error: 'Target student not found' };
  }

  const recipientUserId = student.userId || student._id;
  const companyName = offerDetails.companyName || offerDetails.company || 'Placement Recruiter';
  const emailSubject = `Offer Letter Received - ${companyName}`;

  // Duplicate prevention
  const existingNotif = await Notification.findOne({
    recipientUser: recipientUserId,
    type: 'STAGE_UPDATE',
    link: '/student/applications',
    title: emailSubject
  });

  if (existingNotif && existingNotif.emailSent) {
    return { success: true, skipped: true, reason: 'Offer letter notification already sent', notification: existingNotif };
  }

  let notif = existingNotif;
  if (!notif) {
    notif = await Notification.create({
      userId: recipientUserId,
      recipientUser: recipientUserId,
      recipientRole: 'STUDENT',
      title: emailSubject,
      message: `Your offer letter from ${companyName} has been received by the Placement Cell.`,
      type: 'STAGE_UPDATE',
      link: '/student/applications',
      date: new Date().toISOString().split('T')[0],
      emailSent: false,
      emailSentAt: null,
      emailError: null,
    });
  }

  const targetEmail = options.testRecipientOverride !== undefined ?
                      options.testRecipientOverride :
                      (process.env.EMAIL_TEST_RECIPIENT_OVERRIDE || student.collegeEmail || student.email);

  if (!targetEmail || options.simulateFailure) {
    notif.emailSent = false;
    notif.emailError = options.simulateFailure ? 'Simulated SMTP delivery failure' : 'No valid college email for student';
    await notif.save();
    return { success: false, notification: notif, error: notif.emailError };
  }

  const emailHtml = statusUpdateEmail({
    studentName: student.fullName || student.name || 'Student',
    usn: student.USN || student.usn || '',
    companyName,
    jobTitle: offerDetails.jobRole || offerDetails.jobTitle || 'Engineer',
    driveName: companyName,
    currentStage: 'OFFER_RECEIVED',
    remarks: offerDetails.remarks || 'Offer letter recorded by Placement Cell',
    updatedBy: options.updatedBy || 'Placement Officer',
    portalUrl: getPortalUrl(),
  });

  try {
    const sendResult = await sendEmail(
      targetEmail,
      emailSubject,
      emailHtml
    );

    if (sendResult.success) {
      notif.emailSent = true;
      notif.emailSentAt = new Date();
      notif.emailError = null;
    } else {
      notif.emailSent = false;
      notif.emailError = sendResult.error || 'Delivery rejected by mail server';
    }
    await notif.save();
    return { success: sendResult.success, notification: notif };
  } catch (err) {
    notif.emailSent = false;
    notif.emailError = err.message || 'Email delivery exception';
    await notif.save();
    return { success: false, notification: notif, error: err.message };
  }
}


/**
 * Dispatches notification and emails for a general placement announcement.
 * 
 * @param {object} notificationDoc — Saved Notification document
 * @param {object} [options]
 * @param {string} [options.targetDepartment] — Target department filter
 * @param {string} [options.postedBy] — Name of admin who posted
 * @param {string} [options.testRecipientOverride] — Safe test recipient override
 * @param {string|Array} [options.targetStudentIds] — Limit to specific student(s)
 * @returns {Promise<{ sentCount: number, failedCount: number, skippedDuplicates: number }>}
 */
export async function dispatchGeneralNotification(notificationDoc, options = {}) {
  const recipientRole = (notificationDoc.recipientRole || 'ALL').toUpperCase();
  const recipientUser = notificationDoc.recipientUser;

  // Single-user notification
  if (recipientUser) {
    const student = await Student.findOne({
      $or: [{ userId: recipientUser }, { _id: recipientUser }]
    }).lean();

    if (!student) {
      notificationDoc.emailError = 'Target user profile not found';
      await notificationDoc.save();
      return { sentCount: 0, failedCount: 1, skippedDuplicates: 0 };
    }

    if (notificationDoc.emailSent) {
      return { sentCount: 0, failedCount: 0, skippedDuplicates: 1 };
    }

    const targetEmail = options.testRecipientOverride !== undefined ?
                        options.testRecipientOverride :
                        (process.env.EMAIL_TEST_RECIPIENT_OVERRIDE || student.collegeEmail);

    if (!targetEmail || options.simulateFailure) {
      notificationDoc.emailSent = false;
      notificationDoc.emailError = options.simulateFailure ? 'Simulated SMTP delivery failure' : 'No valid email address found for recipient';
      await notificationDoc.save();
      return { sentCount: 0, failedCount: 1, skippedDuplicates: 0 };
    }

    const emailHtml = announcementEmail({
      studentName: student.fullName || 'Student',
      title: notificationDoc.title,
      message: notificationDoc.message,
      postedBy: options.postedBy || 'TPO Office',
      date: notificationDoc.date || new Date().toISOString().split('T')[0],
      type: notificationDoc.type || 'announcement',
      portalUrl: getPortalUrl(),
    });

    try {
      const sendResult = await sendEmail(
        targetEmail,
        `📢 ${notificationDoc.title}`,
        emailHtml
      );

      if (sendResult.success) {
        notificationDoc.emailSent = true;
        notificationDoc.emailSentAt = new Date();
        notificationDoc.emailError = null;
        await notificationDoc.save();
        return { sentCount: 1, failedCount: 0, skippedDuplicates: 0 };
      } else {
        notificationDoc.emailSent = false;
        notificationDoc.emailError = sendResult.error || 'Delivery rejected';
        await notificationDoc.save();
        return { sentCount: 0, failedCount: 1, skippedDuplicates: 0 };
      }
    } catch (err) {
      notificationDoc.emailSent = false;
      notificationDoc.emailError = err.message;
      await notificationDoc.save();
      return { sentCount: 0, failedCount: 1, skippedDuplicates: 0 };
    }
  }

  // Broadcast to students / ALL
  if (['ALL', 'STUDENT', 'ALL_STUDENTS'].includes(recipientRole)) {
    const studentQuery = {
      accountStatus: 'ACTIVE',
      collegeEmail: { $exists: true, $ne: '' }
    };

    if (options.targetDepartment) {
      studentQuery.department = options.targetDepartment;
    }

    if (options.targetStudentIds) {
      const ids = Array.isArray(options.targetStudentIds) ? options.targetStudentIds : [options.targetStudentIds];
      studentQuery._id = { $in: ids };
    }

    const targetStudents = await Student.find(studentQuery).lean();

    let sentCount = 0;
    let failedCount = 0;
    let skippedDuplicates = 0;

    for (const student of targetStudents) {
      const targetUserId = student.userId || student._id;

      // Duplicate check for broadcast recipient
      const existing = await Notification.findOne({
        recipientUser: targetUserId,
        title: notificationDoc.title,
        message: notificationDoc.message
      });

      if (existing && existing.emailSent) {
        skippedDuplicates++;
        continue;
      }

      let studentNotif = existing;
      if (!studentNotif) {
        studentNotif = await Notification.create({
          userId: targetUserId,
          recipientUser: targetUserId,
          recipientRole: 'STUDENT',
          title: notificationDoc.title,
          message: notificationDoc.message,
          type: notificationDoc.type || 'SYSTEM',
          link: notificationDoc.link || '',
          date: notificationDoc.date || new Date().toISOString().split('T')[0],
          emailSent: false,
          emailSentAt: null,
          emailError: null,
        });
      }

      const targetEmail = options.testRecipientOverride !== undefined ?
                          options.testRecipientOverride :
                          (process.env.EMAIL_TEST_RECIPIENT_OVERRIDE || student.collegeEmail);

      if (!targetEmail || options.simulateFailure) {
        studentNotif.emailSent = false;
        studentNotif.emailError = options.simulateFailure ? 'Simulated SMTP delivery failure' : 'No valid email address found for student';
        await studentNotif.save();
        failedCount++;
        continue;
      }

      const emailHtml = announcementEmail({
        studentName: student.fullName || 'Student',
        title: notificationDoc.title,
        message: notificationDoc.message,
        postedBy: options.postedBy || 'TPO Office',
        date: notificationDoc.date || new Date().toISOString().split('T')[0],
        type: notificationDoc.type || 'announcement',
        portalUrl: getPortalUrl(),
      });

      try {
        const sendResult = await sendEmail(
          targetEmail,
          `📢 ${notificationDoc.title}`,
          emailHtml
        );

        if (sendResult.success) {
          studentNotif.emailSent = true;
          studentNotif.emailSentAt = new Date();
          studentNotif.emailError = null;
          sentCount++;
        } else {
          studentNotif.emailSent = false;
          studentNotif.emailError = sendResult.error || 'Delivery failed';
          failedCount++;
        }
        await studentNotif.save();
      } catch (err) {
        studentNotif.emailSent = false;
        studentNotif.emailError = err.message;
        await studentNotif.save();
        failedCount++;
      }
    }

    return { sentCount, failedCount, skippedDuplicates };
  }

  return { sentCount: 0, failedCount: 0, skippedDuplicates: 0 };
}

export default {
  dispatchDriveNotifications,
  dispatchApplicationStatusNotification,
  dispatchOfferLetterNotification,
  dispatchGeneralNotification,
};

