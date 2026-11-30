/**
 * BEC Placement Portal — Email Templates
 * 
 * Reusable HTML email templates for placement notifications.
 * Each function returns a complete HTML string ready for Nodemailer.
 * 
 * Templates:
 *   1. newDriveEmail           — New placement drive notification
 *   2. announcementEmail       — General placement announcement
 *   3. statusUpdateEmail       — Application status/stage change (SHORTLISTED, SELECTED, REJECTED, etc.)
 *   4. importantNoticeEmail    — Important placement notice / alert
 *   5. passwordSetupEmail      — Secure account invitation & password setup link
 *   6. offerLetterReceivedEmail— Official offer letter received notification
 */

import { getClientUrl } from '../services/emailService.js';

// ─── Shared Styles & Layout ─────────────────────────────────────────────────

const COLORS = {
  primary: '#1e3a5f',
  primaryLight: '#2563eb',
  accent: '#0ea5e9',
  success: '#16a34a',
  successBg: '#f0fdf4',
  successBorder: '#bbf7d0',
  warning: '#d97706',
  warningBg: '#fffbeb',
  warningBorder: '#fde68a',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
  dangerBorder: '#fecaca',
  info: '#0284c7',
  infoBg: '#f0f9ff',
  infoBorder: '#bae6fd',
  text: '#1e293b',
  textMuted: '#64748b',
  textLight: '#94a3b8',
  border: '#e2e8f0',
  background: '#f8fafc',
  white: '#ffffff',
};

/**
 * Wraps email body content in a consistent outer layout shell.
 */
function wrapLayout(bodyContent, preheaderText = '') {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BEC Placement Portal</title>
  <!--[if mso]>
  <style>table, td { border-collapse: collapse; }</style>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.background}; font-family: 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  ${preheaderText ? `<div style="display:none;max-height:0;overflow:hidden;">${preheaderText}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.background};">
    <tr>
      <td align="center" style="padding: 24px 16px;">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" style="max-width: 580px; width: 100%; background-color: ${COLORS.white}; border-radius: 12px; border: 1px solid ${COLORS.border}; box-shadow: 0 1px 3px rgba(0,0,0,0.06);">
          <!-- Header -->
          <tr>
            <td style="padding: 28px 32px 20px; border-bottom: 1px solid ${COLORS.border};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: ${COLORS.primary}; letter-spacing: -0.3px;">
                      🎓 BEC Placement Cell
                    </h1>
                    <p style="margin: 4px 0 0; font-size: 12px; color: ${COLORS.textMuted};">
                      Basaveshwar Engineering College (Autonomous), Bagalkote
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 28px 32px;">
              ${bodyContent}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; border-top: 1px solid ${COLORS.border}; background-color: ${COLORS.background}; border-radius: 0 0 12px 12px;">
              <p style="margin: 0 0 6px; font-size: 12px; color: ${COLORS.textMuted}; text-align: center;">
                This is an automated notification from the BEC Placement Portal.
              </p>
              <p style="margin: 0 0 6px; font-size: 12px; color: ${COLORS.textMuted}; text-align: center;">
                Training &amp; Placement Cell, BEC Bagalkote · S. Nijalingappa Vidyanagar, Bagalkote 587102
              </p>
              <p style="margin: 0; font-size: 11px; color: ${COLORS.textLight}; text-align: center;">
                If you received this in error, please disregard this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ─── Helper: Badge ───────────────────────────────────────────────────────────

function badge(label, bgColor, textColor = '#ffffff') {
  return `<span style="display: inline-block; padding: 3px 10px; border-radius: 20px; background-color: ${bgColor}; color: ${textColor}; font-size: 11px; font-weight: 600; letter-spacing: 0.3px; text-transform: uppercase;">${label}</span>`;
}

// ─── Helper: Info Row ────────────────────────────────────────────────────────

function infoRow(label, value) {
  if (!value && value !== 0) return '';
  return `
    <tr>
      <td style="padding: 7px 12px; font-size: 13px; font-weight: 600; color: ${COLORS.textMuted}; white-space: nowrap; vertical-align: top;">${label}</td>
      <td style="padding: 7px 12px; font-size: 13px; color: ${COLORS.text};">${value}</td>
    </tr>`;
}

// ─── Helper: CTA Button ─────────────────────────────────────────────────────

function ctaButton(text, url, bgColor = COLORS.primaryLight) {
  if (!url) return '';
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 24px 0 8px;">
      <tr>
        <td style="border-radius: 8px; background-color: ${bgColor};">
          <a href="${url}" target="_blank" style="display: inline-block; padding: 12px 28px; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
            ${text}
          </a>
        </td>
      </tr>
    </table>`;
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 1: New Placement Drive
// ═════════════════════════════════════════════════════════════════════════════

export function newDriveEmail(data) {
  const {
    studentName = 'Student',
    companyName = 'Company',
    jobTitle = 'Software Engineer',
    driveName = '',
    packageLpa = 0,
    location = 'Bengaluru',
    deadline = '',
    driveDate = '',
    slotLabel = 'Standard',
    minCgpa = 0,
    maxBacklogs = 0,
    eligibleBranches = [],
    eligibilitySummary = '',
    selectionProcess = [],
    portalUrl = getClientUrl('/'),
  } = data;

  const slotColors = {
    'Super Dream': COLORS.danger,
    'Dream': COLORS.warning,
    'Standard': COLORS.info,
    'Core / Product': COLORS.success,
  };
  const slotColor = slotColors[slotLabel] || COLORS.info;
  const drivesUrl = portalUrl.endsWith('/') ? `${portalUrl}student/drives` : `${portalUrl}/student/drives`;
  const resolvedDriveName = driveName || `${companyName} (${jobTitle})`;
  const resolvedEligibility = eligibilitySummary || `Min CGPA: ${minCgpa > 0 ? minCgpa.toFixed(2) : 'None'} | Max Backlogs: ${maxBacklogs}${eligibleBranches.length > 0 ? ` | Branches: ${eligibleBranches.join(', ')}` : ''}`;

  const body = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: ${COLORS.text};">
      🏢 New Placement Drive: ${companyName}
    </h2>
    <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
      Dear ${studentName},
    </p>
    <p style="margin: 0 0 20px; font-size: 14px; color: ${COLORS.textMuted}; line-height: 1.5;">
      A new placement opportunity has been posted.
    </p>

    <!-- Slot Badge -->
    <div style="margin-bottom: 20px;">
      ${badge(slotLabel, slotColor)} ${badge(`₹${packageLpa} LPA`, COLORS.primary)}
    </div>

    <!-- Drive Details -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${COLORS.background}; border-radius: 8px; border: 1px solid ${COLORS.border}; margin-bottom: 20px;">
      ${infoRow('Company', companyName)}
      ${infoRow('Drive', resolvedDriveName)}
      ${infoRow('Role', jobTitle)}
      ${infoRow('CTC', `₹${packageLpa} LPA`)}
      ${infoRow('Location', location)}
      ${infoRow('Drive Date', driveDate)}
      ${infoRow('Application Deadline', deadline)}
      ${infoRow('Eligibility', resolvedEligibility)}
      ${selectionProcess.length > 0 ? infoRow('Selection Process', selectionProcess.join(' → ')) : ''}
    </table>

    <!-- Urgency Banner -->
    <div style="background: ${COLORS.warningBg}; border: 1px solid ${COLORS.warningBorder}; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;">
      <p style="margin: 0; font-size: 13px; color: ${COLORS.warning}; font-weight: 600;">
        ⏰ Apply before ${deadline || 'the deadline'} to be considered for this drive.
      </p>
    </div>

    ${ctaButton('Open Placement Portal', drivesUrl)}

    <p style="margin: 16px 0 0; font-size: 12px; color: ${COLORS.textLight};">
      Log in to the <a href="${portalUrl}" style="color: ${COLORS.primaryLight};">BEC Placement Portal</a> to check your eligibility and submit your application.
    </p>
  `;

  return wrapLayout(body, `New Placement Drive: ${companyName}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 2: General Announcement
// ═════════════════════════════════════════════════════════════════════════════

export function announcementEmail(data) {
  const {
    studentName = 'Student',
    title = 'Placement Announcement',
    message = '',
    postedBy = 'TPO Office',
    date = new Date().toISOString().split('T')[0],
    type = 'announcement',
    portalUrl = getClientUrl('/'),
  } = data;

  const typeIcons = {
    drive: '🏢',
    announcement: '📢',
    reminder: '⏰',
    training: '📚',
  };
  const icon = typeIcons[type] || '📢';

  const body = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: ${COLORS.text};">
      ${icon} ${title}
    </h2>
    <p style="margin: 0 0 20px; font-size: 14px; color: ${COLORS.textMuted};">
      Hi ${studentName}, here's an important update from the Placement Cell.
    </p>

    <!-- Announcement Content -->
    <div style="background: ${COLORS.infoBg}; border: 1px solid ${COLORS.infoBorder}; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
      <p style="margin: 0; font-size: 14px; color: ${COLORS.text}; line-height: 1.6; white-space: pre-line;">${message}</p>
    </div>

    <!-- Meta -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 16px;">
      ${infoRow('Posted By', postedBy)}
      ${infoRow('Date', date)}
    </table>

    ${ctaButton('Open Placement Portal', portalUrl)}
  `;

  return wrapLayout(body, `${title} — BEC Placement Cell`);
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 3: Targeted Application Status Update (SHORTLISTED, SELECTED, REJECTED, OFFER_RECEIVED)
// ═════════════════════════════════════════════════════════════════════════════

export function statusUpdateEmail(data) {
  const {
    studentName = 'Student',
    usn = '',
    companyName = 'Company',
    jobTitle = 'Position',
    driveName = '',
    previousStage = '',
    currentStage = 'APPLIED',
    remarks = '',
    updatedBy = 'Placement Officer',
    nextSteps = '',
    portalUrl = getClientUrl('/'),
  } = data;

  // Canonical Stage-specific configuration
  const stageConfig = {
    'APPLIED':              { color: COLORS.info,    bg: COLORS.infoBg,    border: COLORS.infoBorder,    icon: '📋', label: 'Application Submitted' },
    'SHORTLISTED':          { color: COLORS.info,    bg: COLORS.infoBg,    border: COLORS.infoBorder,    icon: '✅', label: 'SHORTLISTED' },
    'ASSESSMENT':           { color: COLORS.warning, bg: COLORS.warningBg, border: COLORS.warningBorder, icon: '📝', label: 'Assessment / Online Test' },
    'TECHNICAL_INTERVIEW':  { color: COLORS.warning, bg: COLORS.warningBg, border: COLORS.warningBorder, icon: '💻', label: 'Technical Interview' },
    'HR_INTERVIEW':         { color: COLORS.warning, bg: COLORS.warningBg, border: COLORS.warningBorder, icon: '🤝', label: 'HR Interview' },
    'SELECTED':             { color: COLORS.success, bg: COLORS.successBg, border: COLORS.successBorder, icon: '🎉', label: 'SELECTED' },
    'OFFER_RECEIVED':       { color: COLORS.success, bg: COLORS.successBg, border: COLORS.successBorder, icon: '🎊', label: 'OFFER LETTER RECEIVED' },
    'PLACED':               { color: COLORS.success, bg: COLORS.successBg, border: COLORS.successBorder, icon: '🏆', label: 'PLACED' },
    'REJECTED':             { color: COLORS.danger,  bg: COLORS.dangerBg,  border: COLORS.dangerBorder,  icon: '📌', label: 'REJECTED' },
    'NOT_SELECTED':         { color: COLORS.danger,  bg: COLORS.dangerBg,  border: COLORS.dangerBorder,  icon: '📌', label: 'NOT SELECTED' },
    'WITHDRAWN':            { color: COLORS.textMuted, bg: COLORS.background, border: COLORS.border,     icon: '↩️', label: 'Application Withdrawn' },
  };

  const stageKey = String(currentStage).toUpperCase().replace(/\s+/g, '_');
  const config = stageConfig[stageKey] || stageConfig['APPLIED'];
  const isSelected = stageKey === 'SELECTED' || stageKey === 'PLACED';
  const isShortlisted = stageKey === 'SHORTLISTED';
  const isOfferReceived = ['OFFER_RECEIVED', 'OFFER_LETTER_RECEIVED', 'OFFER_LETTER'].includes(stageKey);
  const isNegative = ['REJECTED', 'NOT_SELECTED'].includes(stageKey);

  const appsUrl = portalUrl.endsWith('/') ? `${portalUrl}student/applications` : `${portalUrl}/student/applications`;
  const resolvedDriveName = driveName || `${companyName} (${jobTitle})`;

  // Build targeted custom body based on the event
  let greetingIntro = '';
  let subjectLine = `Placement Application Update - ${config.label}`;

  if (isShortlisted) {
    subjectLine = 'Placement Update - You Have Been Shortlisted';
    greetingIntro = `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Dear ${studentName},
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
        You have been shortlisted for:
      </p>
    `;
  } else if (isOfferReceived) {
    subjectLine = `Offer Letter Received - ${companyName}`;
    greetingIntro = `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Dear ${studentName},
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
        Your offer letter from <strong>${companyName}</strong> has been received by the Placement Cell.
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.textMuted}; line-height: 1.5;">
        Please log in to the Placement Portal to view the available offer details/document.
      </p>
    `;
  } else if (isSelected) {
    subjectLine = 'Placement Update - Selected';
    greetingIntro = `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Dear ${studentName},
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
        Congratulations. Your application for <strong>${companyName}</strong> has been selected.
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.textMuted}; line-height: 1.5;">
        Please log in to the Placement Portal for further information.
      </p>
    `;
  } else if (isNegative) {
    subjectLine = 'Placement Application Update - Rejected';
    greetingIntro = `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Dear ${studentName},
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
        Your application status for <strong>${companyName}</strong> has been updated to: <strong>${config.label}</strong>.
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.textMuted}; line-height: 1.5;">
        Please log in to the Placement Portal for further details.
      </p>
    `;
  } else {
    greetingIntro = `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Dear ${studentName},
      </p>
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
        Your application status for <strong>${companyName}</strong> has been updated.
      </p>
    `;
  }

  const body = `
    <h2 style="margin: 0 0 8px; font-size: 18px; color: ${COLORS.text};">
      ${config.icon} ${subjectLine}
    </h2>

    ${greetingIntro}

    <!-- Status Banner -->
    <div style="background: ${config.bg}; border: 1px solid ${config.border}; border-radius: 8px; padding: 16px 20px; margin-bottom: 20px; text-align: center;">
      <p style="margin: 0 0 4px; font-size: 16px; font-weight: 700; color: ${config.color};">
        Current Status: ${config.label}
      </p>
    </div>

    <!-- Application Details Table -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${COLORS.background}; border-radius: 8px; border: 1px solid ${COLORS.border}; margin-bottom: 20px;">
      ${infoRow('Student Name', studentName)}
      ${usn ? infoRow('USN', usn) : ''}
      ${infoRow('Company', companyName)}
      ${infoRow('Drive', resolvedDriveName)}
      ${jobTitle ? infoRow('Position', jobTitle) : ''}
      ${previousStage ? infoRow('Previous Stage', previousStage) : ''}
      ${infoRow('Current Status', `<strong style="color: ${config.color};">${config.label}</strong>`)}
      ${remarks ? infoRow('Remarks', remarks) : ''}
      ${infoRow('Updated By', updatedBy)}
    </table>

    ${isShortlisted ? `
      <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
        Please log in to the Placement Portal for further details.
      </p>
    ` : ''}

    ${nextSteps ? `
      <div style="background: ${COLORS.infoBg}; border: 1px solid ${COLORS.infoBorder}; border-radius: 8px; padding: 14px 16px; margin-bottom: 20px;">
        <p style="margin: 0 0 4px; font-size: 12px; font-weight: 700; color: ${COLORS.primary}; text-transform: uppercase; letter-spacing: 0.5px;">
          📌 Next-Step Information:
        </p>
        <p style="margin: 0; font-size: 13px; color: ${COLORS.text}; line-height: 1.5;">
          ${nextSteps}
        </p>
      </div>
    ` : ''}

    ${ctaButton('Open Placement Portal', appsUrl)}

    <p style="margin: 16px 0 0; font-size: 12px; color: ${COLORS.textLight};">
      Basaveshwar Engineering College · Training &amp; Placement Cell
    </p>
  `;

  return wrapLayout(body, subjectLine);
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 4: Important Placement Notice
// ═════════════════════════════════════════════════════════════════════════════

export function importantNoticeEmail(data) {
  const {
    studentName = 'Student',
    title = 'Important Placement Notice',
    message = '',
    urgency = 'high',
    actionRequired = '',
    deadline = '',
    postedBy = 'TPO Office',
    portalUrl = getClientUrl('/'),
  } = data;

  const urgencyConfig = {
    high:   { icon: '🚨', label: 'URGENT', bg: COLORS.dangerBg, border: COLORS.dangerBorder, color: COLORS.danger },
    medium: { icon: '⚠️', label: 'IMPORTANT', bg: COLORS.warningBg, border: COLORS.warningBorder, color: COLORS.warning },
    low:    { icon: 'ℹ️', label: 'NOTICE', bg: COLORS.infoBg, border: COLORS.infoBorder, color: COLORS.info },
  };
  const config = urgencyConfig[urgency] || urgencyConfig.high;

  const body = `
    <div style="margin-bottom: 20px;">
      ${badge(config.label, config.color)}
    </div>

    <h2 style="margin: 0 0 4px; font-size: 18px; color: ${COLORS.text};">
      ${config.icon} ${title}
    </h2>
    <p style="margin: 0 0 20px; font-size: 14px; color: ${COLORS.textMuted};">
      Hi ${studentName}, please review this important notice from the Placement Cell.
    </p>

    <!-- Notice Content -->
    <div style="background: ${config.bg}; border: 1px solid ${config.border}; border-left: 4px solid ${config.color}; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
      <p style="margin: 0; font-size: 14px; color: ${COLORS.text}; line-height: 1.6; white-space: pre-line;">${message}</p>
    </div>

    ${actionRequired ? `
    <!-- Action Required -->
    <div style="background: ${COLORS.warningBg}; border: 1px solid ${COLORS.warningBorder}; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
      <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700; color: ${COLORS.warning};">
        ✋ Action Required:
      </p>
      <p style="margin: 0; font-size: 13px; color: ${COLORS.text};">${actionRequired}</p>
    </div>` : ''}

    ${deadline ? `
    <div style="background: ${COLORS.dangerBg}; border: 1px solid ${COLORS.dangerBorder}; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;">
      <p style="margin: 0; font-size: 13px; font-weight: 600; color: ${COLORS.danger};">
        ⏰ Deadline: ${deadline}
      </p>
    </div>` : ''}

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 16px;">
      ${infoRow('Posted By', postedBy)}
      ${infoRow('Date', new Date().toISOString().split('T')[0])}
    </table>

    ${ctaButton('Open Placement Portal →', portalUrl)}
  `;

  return wrapLayout(body, `${config.label}: ${title} — BEC Placement Cell`);
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 5: Password Setup Email
// ═════════════════════════════════════════════════════════════════════════════

export function passwordSetupEmail(data) {
  const {
    studentName = 'Student',
    usn = '',
    setupUrl = getClientUrl('/reset-password'),
    portalUrl = getClientUrl('/'),
  } = data;

  const body = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: ${COLORS.text};">
      🔐 Set Up Your BEC Placement Portal Password
    </h2>
    <p style="margin: 0 0 20px; font-size: 14px; color: ${COLORS.textMuted};">
      Dear ${studentName}, your placement account has been registered by the Training &amp; Placement Cell.
    </p>

    <div style="background: ${COLORS.infoBg}; border: 1px solid ${COLORS.infoBorder}; border-radius: 8px; padding: 16px 20px; margin-bottom: 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${usn ? infoRow('University Seat No. (USN)', usn) : ''}
        ${infoRow('Account Status', '<strong style="color: #16a34a;">Active</strong>')}
      </table>
    </div>

    <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
      To access placement drives, check eligibility, and submit job applications, please complete your account activation by setting up your password securely:
    </p>

    ${ctaButton('Set Up Your Password →', setupUrl, COLORS.primary)}

    <div style="background: ${COLORS.warningBg}; border: 1px solid ${COLORS.warningBorder}; border-radius: 8px; padding: 12px 16px; margin-20px 0;">
      <p style="margin: 0; font-size: 12px; color: ${COLORS.warning}; font-weight: 600;">
        🔒 Security Notice: This password setup link is valid for 24 hours. For security reasons, do not share or forward this link.
      </p>
    </div>

    <p style="margin: 16px 0 0; font-size: 12px; color: ${COLORS.textMuted};">
      If the button above does not work, copy and paste this secure link directly into your browser:<br/>
      <a href="${setupUrl}" style="color: ${COLORS.primaryLight}; word-break: break-all; font-size: 11px;">${setupUrl}</a>
    </p>
  `;

  return wrapLayout(body, `Set Up Your BEC Placement Portal Password — ${usn || studentName}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE 6: Offer Letter Received
// ═════════════════════════════════════════════════════════════════════════════

export function offerLetterReceivedEmail(data) {
  const {
    studentName = 'Student',
    companyName = 'Company',
    jobTitle = 'Position',
    portalUrl = getClientUrl('/'),
  } = data;

  const appsUrl = portalUrl.endsWith('/') ? `${portalUrl}student/applications` : `${portalUrl}/student/applications`;

  const body = `
    <h2 style="margin: 0 0 8px; font-size: 18px; color: ${COLORS.text};">
      🎊 Offer Letter Received - ${companyName}
    </h2>
    <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text};">
      Dear ${studentName},
    </p>
    <p style="margin: 0 0 16px; font-size: 14px; color: ${COLORS.text}; line-height: 1.5;">
      Your offer letter from <strong>${companyName}</strong> has been received by the Placement Cell.
    </p>
    <p style="margin: 0 0 20px; font-size: 14px; color: ${COLORS.textMuted}; line-height: 1.5;">
      Please log in to the Placement Portal to view the available offer details/document.
    </p>

    <!-- Details Box -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${COLORS.background}; border-radius: 8px; border: 1px solid ${COLORS.border}; margin-bottom: 20px;">
      ${infoRow('Company', companyName)}
      ${jobTitle ? infoRow('Position', jobTitle) : ''}
      ${infoRow('Offer Status', '<strong style="color: #16a34a;">OFFER LETTER RECEIVED</strong>')}
    </table>

    ${ctaButton('Open Placement Portal', appsUrl, COLORS.success)}

    <p style="margin: 16px 0 0; font-size: 12px; color: ${COLORS.textLight};">
      Basaveshwar Engineering College · Training &amp; Placement Cell
    </p>
  `;

  return wrapLayout(body, `Offer Letter Received - ${companyName}`);
}

// ─── Export ──────────────────────────────────────────────────────────────────

export default {
  newDriveEmail,
  announcementEmail,
  statusUpdateEmail,
  importantNoticeEmail,
  passwordSetupEmail,
  offerLetterReceivedEmail,
};
