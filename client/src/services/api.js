// API Service for BEC Placement Portal (Production Ready)

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function fetchJSON(url, options = {}) {
  try {
    const token = localStorage.getItem('bec_jwt_token');
    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

    const res = await fetch(`${API_BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...options.headers,
      },
      ...options,
    });

    const responseText = await res.text();
    let data = {};
    if (responseText && responseText.trim()) {
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        data = { message: responseText };
      }
    }

    if (!res.ok) {
      throw new Error(data.message || `Request failed with status ${res.status}`);
    }
    return data;
  } catch (err) {
    console.warn(`[API Call Warning] ${url}: ${err.message}`);
    throw err;
  }
}

export function buildQuery(params = {}) {
  const clean = {};
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'undefined' && val !== 'null') {
      clean[key] = val;
    }
  });
  const q = new URLSearchParams(clean).toString();
  return q ? `?${q}` : '';
}

export const api = {
  // Auth APIs
  studentLogin: async (identifier, password) => {
    return fetchJSON('/auth/student/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });
  },

  login: async (email, role, password) => {
    return fetchJSON('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, role, password })
    });
  },

  logout: async () => {
    return fetchJSON('/auth/logout', { method: 'POST' });
  },

  refreshToken: async (refreshToken) => {
    return fetchJSON('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken })
    });
  },

  getMe: async () => {
    return fetchJSON('/auth/me');
  },

  getStudentMe: async () => {
    return fetchJSON('/students/me');
  },

  updateStudentMe: async (profileData) => {
    return fetchJSON('/students/me', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  },

  uploadResume: async (resumeData) => {
    return fetchJSON('/students/me/resume', {
      method: 'POST',
      body: JSON.stringify(resumeData)
    });
  },

  deleteResume: async () => {
    return fetchJSON('/students/me/resume', {
      method: 'DELETE'
    });
  },

  getStudentResumeUrl: (studentId = 'me') => {
    return `/api/students/${studentId}/resume`;
  },

  forgotPassword: async (email) => {
    return fetchJSON('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  resetPassword: async (token, newPassword) => {
    return fetchJSON('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  },

  register: async (studentData) => {
    return fetchJSON('/auth/register', {
      method: 'POST',
      body: JSON.stringify(studentData)
    });
  },

  // Companies & Company-Specific Eligibility
  getCompanies: async (params = {}) => {
    return fetchJSON(`/companies${buildQuery(params)}`);
  },

  getCompanyDrives: async (companyId) => {
    return fetchJSON(`/companies/${companyId}/drives`);
  },

  getCompanyEligibility: async (params = {}) => {
    return fetchJSON(`/students/company-eligibility${buildQuery(params)}`);
  },

  // Drives
  getDrives: async (studentId = '', extraParams = {}) => {
    const params = { ...extraParams };
    if (studentId) params.studentId = studentId;
    return fetchJSON(`/drives${buildQuery(params)}`);
  },

  createDrive: async (driveData) => {
    return fetchJSON('/drives', {
      method: 'POST',
      body: JSON.stringify(driveData)
    });
  },

  updateDrive: async (id, driveData) => {
    return fetchJSON(`/drives/${id}`, {
      method: 'PUT',
      body: JSON.stringify(driveData)
    });
  },

  deleteDrive: async (id) => {
    return fetchJSON(`/drives/${id}`, {
      method: 'DELETE'
    });
  },

  getDrivesTracking: async () => {
    return fetchJSON('/drives/tracking');
  },

  getDriveApplications: async (driveId) => {
    return fetchJSON(`/drives/${driveId}/applications`);
  },

  getDriveNotApplied: async (driveId) => {
    return fetchJSON(`/drives/${driveId}/not-applied`);
  },

  // Applications
  getApplications: async (params = {}) => {
    return fetchJSON(`/applications${buildQuery(params)}`);
  },

  applyForDrive: async (driveId, maybeDriveId) => {
    // Supports both applyForDrive(driveId) and legacy applyForDrive(studentId, driveId)
    const targetDriveId = maybeDriveId !== undefined ? maybeDriveId : driveId;
    return fetchJSON('/applications', {
      method: 'POST',
      body: JSON.stringify({ driveId: targetDriveId })
    });
  },

  updateApplicationStatus: async (applicationId, status, remarks) => {
    return fetchJSON(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, remarks })
    });
  },

  // Students Profile, Directory, & Batch Import
  getStudents: async (params = {}) => {
    return fetchJSON(`/students${buildQuery(params)}`);
  },

  getStudentById: async (id) => {
    return fetchJSON(`/students/${id}`);
  },

  createStudent: async (studentData) => {
    return fetchJSON('/students', {
      method: 'POST',
      body: JSON.stringify(studentData)
    });
  },

  updateStudent: async (id, studentData) => {
    return fetchJSON(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(studentData)
    });
  },

  toggleStudentStatus: async (id, accountStatus) => {
    return fetchJSON(`/students/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ accountStatus })
    });
  },

  deleteStudent: async (id) => {
    return fetchJSON(`/students/${id}`, {
      method: 'DELETE'
    });
  },

  updateStudentProfile: async (userId, profileData) => {
    return fetchJSON(`/students/profile/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  },

  importStudents: async (studentsList) => {
    return fetchJSON('/students/import', {
      method: 'POST',
      body: JSON.stringify({ studentsList })
    });
  },

  clearDemoData: async () => {
    return fetchJSON('/students/clear-all', { method: 'DELETE' });
  },

  approveStudent: async (studentId) => {
    return fetchJSON(`/students/${studentId}/approve`, {
      method: 'POST'
    });
  },

  // Notifications & Announcements
  getNotifications: async () => {
    return fetchJSON('/notifications');
  },

  createNotification: async (notifData) => {
    return fetchJSON('/notifications', {
      method: 'POST',
      body: JSON.stringify(notifData)
    });
  },

  // Analytics & Reports
  getAnalytics: async (batch = '') => {
    const query = batch ? `?batch=${batch}` : '';
    return fetchJSON(`/analytics${query}`);
  },

  getPlacementHistory: async () => {
    return fetchJSON('/placements/history');
  },

  // Skill Development Programs (SDP)
  getSDPs: async (params = {}) => {
    return fetchJSON(`/sdps${buildQuery(params)}`);
  },

  getManageSDPs: async (params = {}) => {
    return fetchJSON(`/sdps/manage${buildQuery(params)}`);
  },

  getSDPById: async (id) => {
    return fetchJSON(`/sdps/${id}`);
  },

  createSDP: async (sdpData) => {
    return fetchJSON('/sdps', {
      method: 'POST',
      body: JSON.stringify(sdpData)
    });
  },

  updateSDP: async (id, sdpData) => {
    return fetchJSON(`/sdps/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(sdpData)
    });
  },

  deleteSDP: async (id) => {
    return fetchJSON(`/sdps/${id}`, {
      method: 'DELETE'
    });
  },

  uploadSDPPoster: async (fileData) => {
    return fetchJSON('/sdps/upload-poster', {
      method: 'POST',
      body: JSON.stringify(fileData)
    });
  },

  registerForSDP: async (id) => {
    return fetchJSON(`/sdps/${id}/register`, {
      method: 'POST'
    });
  },

  cancelSDPRegistration: async (id) => {
    return fetchJSON(`/sdps/${id}/register`, {
      method: 'DELETE'
    });
  }
};
