import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { api } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ResumeViewer from '../../components/ResumeViewer';
import {
  Users, Search, Download, Upload, FileText, Trash2, AlertCircle,
  Plus, Edit, FileSpreadsheet, Check, X, Filter, CheckCircle2,
  XCircle, AlertTriangle, ShieldCheck, UserCheck, UserX, Award, GraduationCap,
  Building2, Briefcase, RotateCcw, ChevronDown
} from 'lucide-react';

// Form state aligned to the Excel import column structure.
// Fields marked [FE-ONLY] have no current Student schema equivalent — backend mapping deferred.
const DEFAULT_FORM_STATE = {
  // --- STUDENT INFORMATION ---
  name: '',             // Excel: Name          → Student.fullName
  email: '',            // Excel: Email         → Student.collegeEmail / Student.email
  address: '',          // Excel: Address       → Student.permanentAddress
  phone: '',            // Excel: Phone number  → Student.phone
  usn: '',              // Excel: USN           → Student.USN / Student.usn
  department: 'Information Science & Engineering',
  year: '4',
  semester: '7',

  // --- ACADEMIC INFORMATION ---
  cgpa: '',             // Excel: Current CGPA           → Student.cgpa
  tenthPercentage: '',  // Excel: 10th Percentage        → Student.tenthPercentage
  twelfthPercentage: '',// Excel: 12th % / Diploma GPA   → Student.twelfthPercentage (and Student.diplomaPercentage mirrored)
  activeBacklogsText: '', // Excel: Active backlogs (e.g. "No", "Zero")
  activeBacklogs: '0',   // Excel: Number of active backlogs → Student.activeBacklogs / Student.backlogs
  academicGap: '',      // Excel: Any academic gap

  // --- RESUME ---
  resume: '',           // Excel: Resume (If ready)       → Student.resume / Student.resumeUrl
};

function normalizeHeaderKey(key) {
  if (!key) return '';
  const k = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

  if (k.includes('10th') || k.includes('tenth') || k.includes('sslc') || k.includes('class10')) return 'tenthPercentage';
  if (k.includes('12th') || k.includes('twelfth') || k.includes('puc') || k.includes('class12')) return 'twelfthPercentage';
  if (k.includes('diploma')) return 'diplomaPercentage';
  if (k.includes('usn') || k.includes('roll') || k.includes('regno') || k.includes('register') || k.includes('seatno') || k === 'id' || k === 'studentid') return 'usn';
  if (k.includes('cgpa') || k.includes('gpa')) return 'cgpa';
  if (k.includes('name') || k.includes('candidate') || k.includes('student')) {
    if (!k.includes('usn') && !k.includes('mobile') && !k.includes('phone') && !k.includes('email')) return 'name';
  }
  if (k.includes('email') || k.includes('mail')) return 'email';
  if (k.includes('phone') || k.includes('mobile') || k.includes('contact')) return 'phone';
  if (k.includes('dept') || k.includes('branch') || k.includes('department') || k.includes('course') || k.includes('stream')) return 'department';
  if (k.includes('backlog')) return 'backlogs';
  if (k.includes('year') && !k.includes('passout') && !k.includes('gap')) return 'year';
  if (k.includes('sem') || k.includes('semester')) return 'semester';
  if (k.includes('skill')) return 'skills';
  if (k.includes('resume')) return 'resume';
  if (k.includes('status') || k.includes('placement')) return 'placementStatus';
  if (k.includes('company')) return 'placedCompany';
  if (k.includes('package') || k.includes('ctc') || k.includes('lpa') || k.includes('salary')) return 'placedPackage';
  if (k.includes('role') || k.includes('designation')) return 'placedRole';

  return key.trim();
}

function renderApplicationStatusBadge(status) {
  const s = String(status || 'NOT_APPLIED').toUpperCase();
  if (s === 'NOT_APPLIED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        Not Applied
      </span>
    );
  }
  if (s === 'APPLIED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
        Applied
      </span>
    );
  }
  if (s === 'SHORTLISTED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
        Shortlisted
      </span>
    );
  }
  if (s === 'SELECTED' || s === 'OFFER_RECEIVED' || s === 'PLACED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        Selected
      </span>
    );
  }
  if (s === 'REJECTED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
      {status}
    </span>
  );
}

export default function StudentDirectory() {
  const { showToast } = useNotifications();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({ totalStudents: 0, eligibleStudents: 0, placedStudents: 0, unplacedStudents: 0 });

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [placementFilter, setPlacementFilter] = useState('all');
  const [cgpaFilter, setCgpaFilter] = useState('all');

  // Company & Placement Drive Specific Search State
  const [companies, setCompanies] = useState([]);
  const [companySearchInput, setCompanySearchInput] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [companyDrives, setCompanyDrives] = useState([]);
  const [loadingDrives, setLoadingDrives] = useState(false);
  const [selectedDriveId, setSelectedDriveId] = useState('');
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [driveEligibilityData, setDriveEligibilityData] = useState(null);
  const [driveEligibilityLoading, setDriveEligibilityLoading] = useState(false);
  const [companyStatusFilter, setCompanyStatusFilter] = useState('Eligible');

  const [viewingStudent, setViewingStudent] = useState(null);

  // Edit & Add modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formData, setFormData] = useState(DEFAULT_FORM_STATE);
  const [submitting, setSubmitting] = useState(false);

  // Import modal & preview state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewRecords, setPreviewRecords] = useState([]); // array of { record, isValid, errors }
  const [editingPreviewIndex, setEditingPreviewIndex] = useState(null);
  const [previewFormData, setPreviewFormData] = useState(DEFAULT_FORM_STATE);

  const [approvingStudentId, setApprovingStudentId] = useState(null);

  // Initial load of companies
  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async (query = '') => {
    try {
      const res = await api.getCompanies(query ? { search: query } : {});
      if (res.success) {
        setCompanies(res.companies || []);
      }
    } catch (err) {
      console.warn('[Company fetch warning]', err);
    }
  };

  const handleSelectCompany = async (comp) => {
    setSelectedCompany(comp);
    setCompanySearchInput(comp.name || comp.companyName || '');
    setShowCompanyDropdown(false);
    setSelectedDriveId('');
    setSelectedDrive(null);
    setDriveEligibilityData(null);
    setCompanyDrives([]);
    setCompanyStatusFilter('Eligible');
    setLoadingDrives(true);

    try {
      const res = await api.getCompanyDrives(comp.id || comp._id);
      if (res.success) {
        setCompanyDrives(res.drives || []);
      } else {
        setCompanyDrives([]);
      }
    } catch (err) {
      showToast('Error', 'Failed to retrieve company drives', 'error');
      setCompanyDrives([]);
    } finally {
      setLoadingDrives(false);
    }
  };

  const handleClearCompany = () => {
    setSelectedCompany(null);
    setCompanySearchInput('');
    setShowCompanyDropdown(false);
    setSelectedDriveId('');
    setSelectedDrive(null);
    setDriveEligibilityData(null);
    setCompanyDrives([]);
    setCompanyStatusFilter('Eligible');
  };

  const handleSelectDrive = (driveId) => {
    setSelectedDriveId(driveId);
    if (!driveId) {
      setSelectedDrive(null);
      setDriveEligibilityData(null);
      return;
    }
    const found = companyDrives.find(d => String(d.id || d._id) === String(driveId));
    setSelectedDrive(found || null);
    setCompanyStatusFilter('Eligible');
  };

  const loadDriveEligibility = async () => {
    if (!selectedDrive) return;
    setDriveEligibilityLoading(true);
    try {
      let minCgpa = 0;
      let maxCgpa = 0;
      if (cgpaFilter === '8.5') minCgpa = 8.5;
      else if (cgpaFilter === '7.5') minCgpa = 7.5;
      else if (cgpaFilter === '6.0') minCgpa = 6.0;
      else if (cgpaFilter === 'below6') maxCgpa = 6.0;

      const params = {
        companyId: selectedCompany?.id || selectedCompany?._id || selectedDrive.companyId,
        driveId: selectedDrive.id || selectedDrive._id,
        status: companyStatusFilter,
        search: searchQuery.trim(),
        department: selectedDept !== 'all' ? selectedDept : undefined,
        minCgpa: minCgpa > 0 ? minCgpa : undefined,
        maxCgpa: maxCgpa > 0 ? maxCgpa : undefined
      };

      const res = await api.getCompanyEligibility(params);
      if (res.success) {
        setDriveEligibilityData(res);
      }
    } catch (err) {
      showToast('Eligibility Calculation Failed', err.message || 'Failed to calculate drive eligibility', 'error');
    } finally {
      setDriveEligibilityLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDrive) {
      loadDriveEligibility();
    }
  }, [selectedDrive, companyStatusFilter, searchQuery, selectedDept, cgpaFilter]);

  useEffect(() => {
    if (!selectedDrive) {
      loadStudents();
    }
  }, [selectedDrive, searchQuery, selectedDept, placementFilter, cgpaFilter]);

  const loadStudents = async () => {
    setLoading(true);
    try {
      let minCgpa = 0;
      if (cgpaFilter === '8.5') minCgpa = 8.5;
      else if (cgpaFilter === '7.5') minCgpa = 7.5;
      else if (cgpaFilter === '6.0') minCgpa = 6.0;

      const params = {
        search: searchQuery,
        department: selectedDept,
        placementStatus: placementFilter,
        minCgpa: minCgpa
      };

      const res = await api.getStudents(params);
      if (res.success) {
        let list = res.students || [];

        // Additional client filter for CGPA < 6.0 if selected
        if (cgpaFilter === 'below6') {
          list = list.filter(s => (s.cgpa || 0) < 6.0);
        }

        setStudents(list);

        if (res.metrics) {
          setMetrics(res.metrics);
        } else {
          // Client fallback metric calculation
          const total = list.length;
          const placed = list.filter(s => ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED'].includes(s.placementStatus)).length;
          const eligible = list.filter(s => s.placementStatus === 'Eligible' || ((s.cgpa || 0) >= 6.0 && (s.backlogs || 0) === 0)).length;
          setMetrics({
            totalStudents: total,
            eligibleStudents: eligible,
            placedStudents: placed,
            unplacedStudents: total - placed
          });
        }
      }
    } catch (err) {
      showToast('Error', err.message || 'Failed to load student records', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Open Add Student Modal
  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setFormData(DEFAULT_FORM_STATE);
    setShowEditModal(true);
  };

  // Open Edit Student Modal — maps existing student fields into the Excel-aligned form shape
  const handleOpenEditModal = (student) => {
    setEditingStudent(student);
    const addr = typeof student.permanentAddress === 'object' && student.permanentAddress !== null
      ? [
          student.permanentAddress.houseBuilding,
          student.permanentAddress.street,
          student.permanentAddress.area,
          student.permanentAddress.townCity,
          student.permanentAddress.taluk,
          student.permanentAddress.district,
          student.permanentAddress.state,
          student.permanentAddress.pincode
        ].filter(Boolean).join(', ')
      : (student.address || '');

    setFormData({
      name: student.name || student.fullName || '',
      email: student.email || student.collegeEmail || '',
      address: addr || student.address || '',
      phone: student.phone || student.studentMobile || '',
      usn: student.usn || student.USN || '',
      department: student.department || student.branch || 'Information Science & Engineering',
      year: String(student.year || 4),
      semester: String(student.semester || student.currentSemester || 7),
      cgpa: student.cgpa !== undefined ? String(student.cgpa) : '',
      tenthPercentage: student.tenthPercentage !== undefined ? String(student.tenthPercentage) : '',
      twelfthPercentage: student.twelfthPercentage !== undefined
        ? String(student.twelfthPercentage)
        : student.diplomaPercentage !== undefined ? String(student.diplomaPercentage) : '',
      activeBacklogsText: '',  // not stored in DB; leave blank on edit
      activeBacklogs: student.activeBacklogs !== undefined ? String(student.activeBacklogs)
        : student.backlogs !== undefined ? String(student.backlogs) : '0',
      academicGap: '',  // not stored in DB; leave blank on edit
      resume: student.resume || student.resumeUrl || '',
    });
    setShowEditModal(true);
  };

  // Save changes (Add or Edit) — payload uses backend-compatible field names
  const handleSaveStudent = async (e) => {
    e.preventDefault();

    const cleanUsn = (formData.usn || '').trim().toUpperCase();
    const cleanName = (formData.name || '').trim();
    const cleanEmail = (formData.email || '').trim().toLowerCase();

    if (!cleanUsn) {
      showToast('Validation Error', 'USN is required.', 'error');
      return;
    }
    if (!cleanName) {
      showToast('Validation Error', 'Full Name is required.', 'error');
      return;
    }
    if (!cleanEmail) {
      showToast('Validation Error', 'College email is required.', 'error');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      showToast('Validation Error', 'Invalid email address.', 'error');
      return;
    }

    if (formData.cgpa !== '') {
      const numCgpa = parseFloat(formData.cgpa);
      if (isNaN(numCgpa) || numCgpa < 0 || numCgpa > 10) {
        showToast('Validation Error', 'CGPA must be between 0 and 10.', 'error');
        return;
      }
    }

    // Client-side duplicate check (when creating new student)
    if (!editingStudent) {
      const usnExists = students.some(s => (s.usn || s.USN || '').toUpperCase() === cleanUsn);
      const emailExists = students.some(s => (s.email || s.collegeEmail || '').toLowerCase() === cleanEmail);
      if (usnExists && emailExists) {
        showToast('Duplicate Student', 'Student already exists.', 'error');
        return;
      } else if (usnExists) {
        showToast('Duplicate Student', 'Student already exists with this USN.', 'error');
        return;
      } else if (emailExists) {
        showToast('Duplicate Student', 'Student already exists with this college email.', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      const numBacklogs = parseInt(formData.activeBacklogs, 10) || 0;
      const numCgpa = parseFloat(formData.cgpa) || 0;
      const numTenth = parseFloat(formData.tenthPercentage) || 0;
      const numTwelfth = parseFloat(formData.twelfthPercentage) || 0;

      const payload = {
        // Identity
        usn: cleanUsn,
        USN: cleanUsn,
        name: cleanName,
        fullName: cleanName,
        email: cleanEmail,
        collegeEmail: cleanEmail,
        phone: formData.phone || '',
        address: formData.address || '',

        // Academic
        department: formData.department || 'Information Science & Engineering',
        branch: formData.department || 'Information Science & Engineering',
        year: parseInt(formData.year, 10) || 4,
        semester: parseInt(formData.semester, 10) || 7,
        currentSemester: parseInt(formData.semester, 10) || 7,
        cgpa: numCgpa,
        tenthPercentage: numTenth,
        twelfthPercentage: numTwelfth,   // Excel: 12th % / Diploma GPA → Student.twelfthPercentage
        diplomaPercentage: numTwelfth,   // mirrored so either field in DB is populated
        backlogs: numBacklogs,
        activeBacklogs: numBacklogs,
        totalHistoryBacklogs: numBacklogs,

        // Resume
        resume: formData.resume || '',
        resumeUrl: formData.resume || '',
      };

      if (editingStudent) {
        const targetId = editingStudent.id || editingStudent._id || editingStudent.usn;
        const res = await api.updateStudent(targetId, payload);
        if (res.success) {
          showToast('Updated', res.message || 'Student record updated successfully!', 'success');
          setShowEditModal(false);
          await loadStudents();
          if (selectedDrive) await loadDriveEligibility();
        }
      } else {
        const res = await api.createStudent(payload);
        if (res.success) {
          showToast('Student Registered', res.message || 'Student account created and password setup email dispatched.', 'success');
          setShowEditModal(false);
          await loadStudents();
          if (selectedDrive) await loadDriveEligibility();
        }
      }
    } catch (err) {
      showToast('Save Failed', err.message || 'Failed to save student record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };


  // Approve / Verify Student Profile
  const handleApproveStudent = async (student) => {
    const studentId = student.id || student._id || student.usn || student.USN;
    const studentName = student.name || student.fullName || student.usn;
    setApprovingStudentId(studentId);
    try {
      const res = await api.approveStudent(studentId);
      if (res.success) {
        showToast('Student Approved', `Profile for ${studentName} (${student.usn || student.USN}) verified and approved successfully.`, 'success');
        loadStudents();
      } else {
        showToast('Approval Failed', res.message || 'Could not approve student.', 'error');
      }
    } catch (err) {
      showToast('Error', err.message || 'Failed to approve student profile.', 'error');
    } finally {
      setApprovingStudentId(null);
    }
  };

  // Toggle Account Active / Inactive Status
  const handleToggleStatus = async (student) => {
    const targetId = student.id || student._id || student.usn;
    const currentStatus = student.accountStatus || 'ACTIVE';
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    try {
      const res = await api.toggleStudentStatus(targetId, newStatus);
      if (res.success) {
        showToast('Status Updated', `Account status for ${student.usn} changed to ${newStatus}.`, 'success');
        setStudents(prev => prev.map(item => {
          if ((item.id || item._id || item.usn) === targetId) {
            return { ...item, accountStatus: newStatus };
          }
          return item;
        }));
      }
    } catch (err) {
      showToast('Update Failed', err.message || 'Failed to update status.', 'error');
    }
  };

  // Delete Student
  const handleDeleteStudent = async (student) => {
    const sName = student.name || student.fullName || student.usn;
    if (!window.confirm(`Are you sure you want to delete student "${sName}" (${student.usn})? This will also deactivate their login account.`)) return;

    try {
      const targetId = student.id || student._id || student.usn;
      const res = await api.deleteStudent(targetId);
      if (res.success) {
        showToast('Deleted', res.message || 'Student record deleted.', 'success');
        loadStudents();
      }
    } catch (err) {
      showToast('Delete Failed', err.message || 'Unable to delete student.', 'error');
    }
  };

  // Download Sample Template CSV
  const handleDownloadSampleCSV = () => {
    const headers = ['USN', 'Name', 'Email', 'Phone', 'Department', 'Branch', 'Year', 'Semester', 'CGPA', '10th Percentage', '12th/Diploma Percentage', 'Backlogs', 'Skills'];
    const sample1 = ['01BEC001', 'Anand Kulkarni', 'anand.cs@bec.ac.in', '9845012345', 'Computer Science & Engineering', 'CSE', '4', '7', '8.75', '92.5', '90.0', '0', 'React, Node.js, Python'];
    const sample2 = ['01BEC002', 'Priya Patil', 'priya.is@bec.ac.in', '9845098765', 'Information Science & Engineering', 'ISE', '4', '7', '8.20', '88.0', '86.5', '0', 'Java, SQL, AWS'];

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), sample1.join(','), sample2.join(',')].join('\n');
    const a = document.createElement('a');
    a.setAttribute('href', encodeURI(csvContent));
    a.setAttribute('download', 'BEC_Student_Import_Template.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Parse Excel / CSV / JSON File for Import Preview
  const handleFileSelectForImport = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setImporting(true);
    try {
      let rawRecords = [];

      for (const file of files) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        // Map flexible headers to normalized keys
        const mapped = rawJson.map((row, rowIdx) => {
          const normObj = {};
          Object.keys(row).forEach(rawKey => {
            const cleanKey = normalizeHeaderKey(rawKey);
            const val = String(row[rawKey]).trim();
            if (cleanKey) normObj[cleanKey] = val;
          });

          // Fallbacks for USN / Name / Email if header was ambiguous
          if (!normObj.usn) {
            const foundUsn = Object.values(row).find(v => /^[0-9A-Z]{8,12}$/i.test(String(v).trim()));
            if (foundUsn) normObj.usn = String(foundUsn).trim();
          }
          if (!normObj.name) {
            const foundName = Object.values(row).find(v => {
              const str = String(v).trim();
              return str.length >= 2 && /^[a-zA-Z\s\.\']{2,60}$/.test(str) && !str.includes('@') && str !== normObj.usn;
            });
            if (foundName) normObj.name = String(foundName).trim();
          }
          if (!normObj.email) {
            const foundEmail = Object.values(row).find(v => String(v).includes('@'));
            if (foundEmail) normObj.email = String(foundEmail).trim();
          }

          return normObj;
        });

        rawRecords.push(...mapped);
      }

      // Validate parsed records locally and build preview list
      const validatedList = validateImportRecords(rawRecords);
      setPreviewRecords(validatedList);
      setShowImportModal(true);
    } catch (err) {
      showToast('File Reading Failed', err.message || 'Error parsing Excel/CSV file.', 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  // Validate array of imported records
  const validateImportRecords = (records) => {
    const usnSet = new Set();
    const emailSet = new Set();

    const existingUsns = new Set(students.map(s => (s.usn || s.USN || '').toUpperCase()));
    const existingEmails = new Set(students.map(s => (s.email || s.collegeEmail || '').toLowerCase()));

    return records.map((rec, idx) => {
      const errors = [];
      const cleanUsn = String(rec.usn || '').trim().toUpperCase();
      const cleanName = String(rec.name || rec.fullName || '').trim();
      const cleanEmail = String(rec.email || rec.collegeEmail || '').trim().toLowerCase();

      if (!cleanUsn) errors.push('Missing USN');
      if (!cleanName) errors.push('Missing Name');
      if (cleanEmail && !cleanEmail.includes('@')) errors.push('Invalid Email format');

      // Duplicate detection in file
      if (cleanUsn) {
        if (usnSet.has(cleanUsn)) errors.push(`Duplicate USN '${cleanUsn}' in file`);
        else usnSet.add(cleanUsn);
      }
      if (cleanEmail) {
        if (emailSet.has(cleanEmail)) errors.push(`Duplicate Email '${cleanEmail}' in file`);
        else emailSet.add(cleanEmail);
      }

      // Check DB duplication notice
      const isExistingInDb = (cleanUsn && existingUsns.has(cleanUsn)) || (cleanEmail && existingEmails.has(cleanEmail));

      const normalized = {
        usn: cleanUsn,
        name: cleanName,
        email: cleanEmail || (cleanUsn ? `${cleanUsn.toLowerCase()}@bec.ac.in` : ''),
        phone: String(rec.phone || ''),
        department: rec.department || 'Information Science & Engineering',
        branch: rec.branch || rec.department || 'Information Science & Engineering',
        year: parseInt(rec.year, 10) || 4,
        semester: parseInt(rec.semester, 10) || 7,
        cgpa: parseFloat(rec.cgpa) || 0,
        tenthPercentage: parseFloat(rec.tenthPercentage) || 0,
        twelfthPercentage: parseFloat(rec.twelfthPercentage) || 0,
        diplomaPercentage: parseFloat(rec.diplomaPercentage) || 0,
        backlogs: parseInt(rec.backlogs, 10) || 0,
        skills: rec.skills || '',
        placementStatus: rec.placementStatus || 'Not Placed',
        placedCompany: rec.placedCompany || '',
        placedPackage: parseFloat(rec.placedPackage) || 0,
        isExistingInDb
      };

      return {
        record: normalized,
        isValid: errors.length === 0,
        errors,
        isExistingInDb
      };
    });
  };

  // Remove a record from preview
  const handleRemovePreviewRecord = (index) => {
    setPreviewRecords(prev => prev.filter((_, i) => i !== index));
  };

  // Edit a record in preview
  const handleOpenEditPreview = (index) => {
    setEditingPreviewIndex(index);
    const item = previewRecords[index].record;
    setPreviewFormData({
      ...DEFAULT_FORM_STATE,
      ...item,
      skills: Array.isArray(item.skills) ? item.skills.join(', ') : item.skills
    });
  };

  const handleSavePreviewEdit = (e) => {
    e.preventDefault();
    if (editingPreviewIndex === null) return;

    const cleanUsn = previewFormData.usn.trim().toUpperCase();
    const cleanName = previewFormData.name.trim();
    const cleanEmail = previewFormData.email.trim().toLowerCase();

    const errors = [];
    if (!cleanUsn) errors.push('Missing USN');
    if (!cleanName) errors.push('Missing Name');
    if (!cleanEmail || !cleanEmail.includes('@')) errors.push('Invalid Email format');

    const updatedRecord = {
      ...previewFormData,
      usn: cleanUsn,
      name: cleanName,
      email: cleanEmail
    };

    setPreviewRecords(prev => {
      const next = [...prev];
      next[editingPreviewIndex] = {
        record: updatedRecord,
        isValid: errors.length === 0,
        errors,
        isExistingInDb: false
      };
      return next;
    });

    setEditingPreviewIndex(null);
    showToast('Record Updated', 'Preview record corrected.', 'info');
  };

  // Submit Bulk Import to Backend
  const handleConfirmImport = async () => {
    const recordsToImport = previewRecords.map(r => r.record);

    if (recordsToImport.length === 0) {
      showToast('Import Error', 'No records available to import.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await api.importStudents(recordsToImport);
      if (res.success) {
        const sum = res.summary || {};
        const successMsg = res.message || `Processed ${sum.total || recordsToImport.length} rows: ${sum.created || 0} created, ${sum.skipped || 0} skipped, ${sum.failed || 0} failed.`;
        showToast('Import Completed', successMsg, 'success');

        if (res.credentials && res.credentials.length > 0) {
          const credHeaders = ['USN', 'Email', 'TemporaryPassword'];
          const credRows = res.credentials.map(c => [c.usn, c.email, c.temporaryPassword]);
          const csvText = [credHeaders.join(','), ...credRows.map(r => r.join(','))].join('\n');
          const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `student_credentials_${new Date().toISOString().split('T')[0]}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          showToast('Credentials Downloaded', `Generated secure credentials for ${res.credentials.length} new student accounts. Saved CSV.`, 'info');
        }

        setShowImportModal(false);
        setPreviewRecords([]);
        await loadStudents();
        if (selectedDrive) {
          await loadDriveEligibility();
        }
      }
    } catch (err) {
      showToast('Import Failed', err.message || 'Error processing batch import.', 'error');
    } finally {
      setImporting(false);
    }
  };

  // Export Filtered Student Data to CSV
  const handleExportCSV = () => {
    const headers = ['USN', 'Name', 'Email', 'Phone', 'Department', 'Branch', 'Year', 'Semester', 'CGPA', 'Backlogs', '10th%', '12th%', 'Diploma%', 'PlacementStatus', 'PlacedCompany', 'PlacedRole', 'PlacedPackageLPA'];
    const rows = students.map(s => [
      s.usn || s.USN || '',
      `"${(s.name || s.fullName || '').replace(/"/g, '""')}"`,
      `"${(s.email || s.collegeEmail || '').replace(/"/g, '""')}"`,
      `"${(s.phone || '').replace(/"/g, '""')}"`,
      `"${(s.department || '').replace(/"/g, '""')}"`,
      `"${(s.branch || s.department || '').replace(/"/g, '""')}"`,
      s.year || 4,
      s.semester || s.currentSemester || 7,
      s.cgpa || 0,
      s.backlogs ?? s.activeBacklogs ?? 0,
      s.tenthPercentage || 0,
      s.twelfthPercentage || 0,
      s.diplomaPercentage || 0,
      s.placementStatus || 'Not Placed',
      `"${(s.placedCompany || '').replace(/"/g, '""')}"`,
      `"${(s.placedRole || '').replace(/"/g, '""')}"`,
      s.placedPackage || 0
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.setAttribute('href', encodeURI(csvContent));
    a.setAttribute('download', `BEC_Students_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const validPreviewCount = previewRecords.filter(r => r.isValid).length;
  const invalidPreviewCount = previewRecords.length - validPreviewCount;


  const isDriveActive = Boolean(selectedDrive && driveEligibilityData);
  let displayedStudents = isDriveActive
    ? (driveEligibilityData.students || [])
    : students;
  if (cgpaFilter === 'below6') {
    displayedStudents = displayedStudents.filter(s => (s.cgpa || 0) < 6.0);
  }
  const isTableLoading = isDriveActive ? driveEligibilityLoading : loading;

  const currentMetrics = isDriveActive && driveEligibilityData?.summary
    ? {
        totalStudents: driveEligibilityData.summary.totalStudents,
        eligibleStudents: driveEligibilityData.summary.eligible,
        placedStudents: driveEligibilityData.summary.selected,
        unplacedStudents: driveEligibilityData.summary.notApplied
      }
    : metrics;

  const driveSummary = driveEligibilityData?.summary;

  const filteredCompanyList = companies.filter(c => {
    const q = companySearchInput.toLowerCase().trim();
    if (!q) return true;
    const name = (c.name || c.companyName || '').toLowerCase();
    const ind = (c.industry || '').toLowerCase();
    return name.includes(q) || ind.includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fadeIn">

      {/* Header + Action Bar */}
      <div className="card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
              <Users style={{ width: '1.375rem', height: '1.375rem', color: '#1E3A5F' }} />
              Student Management
            </h1>
            <p style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
              Institutional Student Directory, Bulk Excel/CSV Import, Authentication & Placement Status Management
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleOpenAddModal}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              <Plus style={{ width: '0.875rem', height: '0.875rem' }} /> Add Student
            </button>

            <button
              onClick={() => { setPreviewRecords([]); setShowImportModal(true); }}
              className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
            >
              <Upload style={{ width: '0.875rem', height: '0.875rem', color: '#1E3A5F' }} /> Import Students
            </button>

            <button onClick={handleExportCSV} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">
              <Download style={{ width: '0.875rem', height: '0.875rem', color: '#16A34A' }} /> Export Students
            </button>
          </div>
        </div>

        {/* Top Metric Cards Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200" style={{ borderColor: '#E2E8F0' }}>
          <div className="p-3.5 rounded-lg border flex items-center justify-between" style={{ backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' }}>
            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isDriveActive ? 'Total Evaluated' : 'Total Students'}
              </p>
              <h3 style={{ fontSize: '1.375rem', fontWeight: 800, color: '#0F172A', marginTop: '0.125rem' }}>{currentMetrics.totalStudents}</h3>
            </div>
            <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '8px', backgroundColor: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
            </div>
          </div>

          <div className="p-3.5 rounded-lg border flex items-center justify-between" style={{ backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }}>
            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#15803D', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isDriveActive ? 'Eligible for Drive' : 'Eligible Students'}
              </p>
              <h3 style={{ fontSize: '1.375rem', fontWeight: 800, color: '#14532D', marginTop: '0.125rem' }}>{currentMetrics.eligibleStudents}</h3>
            </div>
            <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '8px', backgroundColor: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck style={{ width: '1.25rem', height: '1.25rem', color: '#16A34A' }} />
            </div>
          </div>

          <div className="p-3.5 rounded-lg border flex items-center justify-between" style={{ backgroundColor: '#FEFCE8', borderColor: '#FEF08A' }}>
            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#A16207', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isDriveActive ? 'Drive Selected / Placed' : 'Placed Students'}
              </p>
              <h3 style={{ fontSize: '1.375rem', fontWeight: 800, color: '#713F12', marginTop: '0.125rem' }}>{currentMetrics.placedStudents}</h3>
            </div>
            <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '8px', backgroundColor: '#FEF9C3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award style={{ width: '1.25rem', height: '1.25rem', color: '#CA8A04' }} />
            </div>
          </div>

          <div className="p-3.5 rounded-lg border flex items-center justify-between" style={{ backgroundColor: '#FDF2F2', borderColor: '#FCA5A5' }}>
            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#991B1B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isDriveActive ? 'Drive Not Applied' : 'Unplaced Students'}
              </p>
              <h3 style={{ fontSize: '1.375rem', fontWeight: 800, color: '#7F1D1D', marginTop: '0.125rem' }}>{currentMetrics.unplacedStudents}</h3>
            </div>
            <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '8px', backgroundColor: '#FEE2E2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UserX style={{ width: '1.25rem', height: '1.25rem', color: '#DC2626' }} />
            </div>
          </div>
        </div>

        {/* Company / Placement Drive Filter Section */}
        <div className="p-3.5 rounded-xl border bg-slate-50 border-slate-200 mt-1">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Building2 style={{ width: '1.125rem', height: '1.125rem', color: '#1E3A5F' }} />
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">Company-Based Eligible Student Search</span>
                <span className="text-[11px] text-slate-500">Filter students based on specific company drive eligibility criteria and canonical application statuses</span>
              </div>
            </div>
            {selectedCompany && (
              <button
                type="button"
                onClick={handleClearCompany}
                className="btn btn-secondary btn-xs inline-flex items-center gap-1 text-slate-600 hover:text-red-600"
                title="Reset Company & Drive Filter"
              >
                <RotateCcw style={{ width: '0.75rem', height: '0.75rem' }} /> Clear Company Filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 1. Company Search & Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Building2 style={{ width: '0.875rem', height: '0.875rem', color: '#64748B' }} /> Company
              </label>
              {!selectedCompany ? (
                <div className="relative">
                  <Search style={{ width: '1rem', height: '1rem', color: '#94A3B8', position: 'absolute', left: '0.75rem', top: '0.625rem', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className="input-field pl-9"
                    placeholder="Search company (e.g. Infosys, TCS, Accenture)..."
                    value={companySearchInput}
                    onChange={e => {
                      setCompanySearchInput(e.target.value);
                      setShowCompanyDropdown(true);
                    }}
                    onFocus={() => setShowCompanyDropdown(true)}
                  />
                  {showCompanyDropdown && (
                    <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-56 overflow-y-auto">
                      {filteredCompanyList.length === 0 ? (
                        <div className="p-3 text-xs text-slate-500 text-center">No companies found</div>
                      ) : (
                        filteredCompanyList.map(c => (
                          <button
                            key={c.id || c._id}
                            type="button"
                            onClick={() => handleSelectCompany(c)}
                            className="w-full text-left px-3 py-2.5 hover:bg-blue-50 flex items-center justify-between border-b border-slate-100 last:border-b-0 transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                                <Building2 style={{ width: '0.875rem', height: '0.875rem' }} />
                              </div>
                              <div>
                                <span className="font-bold text-xs text-slate-900 block">{c.name || c.companyName}</span>
                                <span className="text-[11px] text-slate-500">{c.industry || 'Campus Recruiter'}</span>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between p-2 rounded-lg bg-blue-50 border border-blue-200">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded bg-blue-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                      <Building2 style={{ width: '0.875rem', height: '0.875rem' }} />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-blue-950">{selectedCompany.name || selectedCompany.companyName}</p>
                      <p className="text-[10px] text-blue-700">{selectedCompany.industry || 'Selected Recruiter'}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearCompany}
                    className="p-1 hover:bg-blue-200 rounded text-blue-800 transition-colors"
                    title="Change Company"
                  >
                    <X style={{ width: '0.875rem', height: '0.875rem' }} />
                  </button>
                </div>
              )}
            </div>

            {/* 2. Placement Drive / Package Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Briefcase style={{ width: '0.875rem', height: '0.875rem', color: '#64748B' }} /> Drive / Package
              </label>
              <select
                className="input-field"
                value={selectedDriveId}
                onChange={e => handleSelectDrive(e.target.value)}
                disabled={!selectedCompany || loadingDrives}
              >
                <option value="">
                  {loadingDrives
                    ? 'Loading drives...'
                    : !selectedCompany
                    ? 'Select a company first'
                    : companyDrives.length === 0
                    ? `No drives found for ${selectedCompany.name || selectedCompany.companyName}`
                    : 'Select placement drive / package'}
                </option>
                {companyDrives.map(d => (
                  <option key={d.id || d._id} value={d.id || d._id}>
                    {d.companyName} - {d.packageLpa} LPA · {d.jobTitle} (Min CGPA: {d.minCgpa})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Status Filter (active when drive is selected) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Filter style={{ width: '0.875rem', height: '0.875rem', color: '#64748B' }} /> Student Status
              </label>
              <select
                className="input-field font-semibold"
                value={companyStatusFilter}
                onChange={e => setCompanyStatusFilter(e.target.value)}
                disabled={!selectedDrive}
              >
                <option value="Eligible">Eligible {driveSummary ? `(${driveSummary.eligible})` : ''}</option>
                <option value="All">All Students {driveSummary ? `(${driveSummary.totalStudents})` : ''}</option>
                <option value="Not Eligible">Not Eligible {driveSummary ? `(${driveSummary.notEligible})` : ''}</option>
                <option value="Not Applied">Not Applied {driveSummary ? `(${driveSummary.notApplied})` : ''}</option>
                <option value="Applied">Applied {driveSummary ? `(${driveSummary.applied})` : ''}</option>
                <option value="Shortlisted">Shortlisted {driveSummary ? `(${driveSummary.shortlisted})` : ''}</option>
                <option value="Selected">Selected {driveSummary ? `(${driveSummary.selected})` : ''}</option>
                <option value="Rejected">Rejected {driveSummary ? `(${driveSummary.rejected})` : ''}</option>
              </select>
            </div>
          </div>

          {/* Drive Active Banner & Live Status Tabs */}
          {isDriveActive && (
            <div className="mt-3.5 p-3.5 rounded-lg bg-slate-900 text-white shadow-sm border border-slate-800 animate-fadeIn">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white uppercase tracking-wider">
                      Drive Active
                    </span>
                    <h3 className="text-sm font-extrabold text-white">
                      Eligible Students for {selectedCompany?.name || selectedCompany?.companyName} - {selectedDrive?.packageLpa} LPA
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Role: <span className="text-slate-200 font-semibold">{selectedDrive?.jobTitle}</span> · Min CGPA: <span className="text-slate-200 font-semibold">{selectedDrive?.minCgpa}</span> · Max Backlogs: <span className="text-slate-200 font-semibold">{selectedDrive?.maxBacklogs}</span> · Allowed Depts: <span className="text-slate-200 font-semibold">{selectedDrive?.eligibleBranches?.join(', ') || 'All Departments'}</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Eligible</span>
                    <span className="text-2xl font-black text-emerald-400 leading-none">{driveSummary?.eligible || 0}</span>
                  </div>
                </div>
              </div>

              {/* Status Tabs/Pills */}
              <div className="flex items-center gap-1.5 flex-wrap mt-3 pt-3 border-t border-slate-800">
                {[
                  { id: 'Eligible', label: 'Eligible', count: driveSummary?.eligible },
                  { id: 'All', label: 'All Students', count: driveSummary?.totalStudents },
                  { id: 'Not Eligible', label: 'Not Eligible', count: driveSummary?.notEligible },
                  { id: 'Not Applied', label: 'Not Applied', count: driveSummary?.notApplied },
                  { id: 'Applied', label: 'Applied', count: driveSummary?.applied },
                  { id: 'Shortlisted', label: 'Shortlisted', count: driveSummary?.shortlisted },
                  { id: 'Selected', label: 'Selected', count: driveSummary?.selected },
                  { id: 'Rejected', label: 'Rejected', count: driveSummary?.rejected },
                ].map(pill => {
                  const isActive = companyStatusFilter.toLowerCase() === pill.id.toLowerCase();
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setCompanyStatusFilter(pill.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm ring-1 ring-white/30'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {pill.label} <span className="opacity-75 font-normal">({pill.count !== undefined ? pill.count : 0})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Search & Multi-Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="relative">
            <Search style={{ width: '1rem', height: '1rem', color: '#64748B', position: 'absolute', left: '0.75rem', top: '0.625rem', pointerEvents: 'none' }} />
            <input
              type="text"
              className="input-field pl-9"
              placeholder={isDriveActive ? "Search within drive results (USN, Name, Skill)…" : "Search USN, Name, Email, Skill…"}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <select className="input-field" value={selectedDept} onChange={e => setSelectedDept(e.target.value)}>
            <option value="all">All Departments / Branches</option>
            <option value="Information Science & Engineering">ISE - Information Science</option>
            <option value="Computer Science & Engineering">CSE - Computer Science</option>
            <option value="Artificial Intelligence & Machine Learning">AIML - AI & Machine Learning</option>
            <option value="Electronics & Communication Engineering">ECE - Electronics & Comm</option>
            <option value="Electrical & Electronics Engineering">EEE - Electrical & Electronics</option>
            <option value="Mechanical Engineering">MECH - Mechanical Engg</option>
            <option value="Civil Engineering">CIVIL - Civil Engg</option>
            <option value="Biotechnology">BT - Biotechnology</option>
          </select>

          <select className="input-field" value={cgpaFilter} onChange={e => setCgpaFilter(e.target.value)}>
            <option value="all">All CGPA Criteria</option>
            <option value="8.5">CGPA ≥ 8.5 (High Performers)</option>
            <option value="7.5">CGPA ≥ 7.5 (First Class Distinction)</option>
            <option value="6.0">CGPA ≥ 6.0 (First Class)</option>
            <option value="below6">CGPA &lt; 6.0 (Needs Improvement)</option>
          </select>

          <select
            className="input-field"
            value={placementFilter}
            onChange={e => setPlacementFilter(e.target.value)}
            disabled={isDriveActive}
            title={isDriveActive ? "General placement filter disabled when Company Drive is active" : "Filter by general placement status"}
          >
            <option value="all">{isDriveActive ? "General Status Filter (N/A in Drive Mode)" : "All Placement Statuses"}</option>
            <option value="Not Placed">Not Placed / Unplaced</option>
            <option value="Placed">Placed</option>
            <option value="Selected / Offer Received">Selected / Offer Received</option>
            <option value="Eligible">Eligible Candidate (General)</option>
            <option value="Not Eligible">Not Eligible</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Main Student Directory Table */}
      <div className="card overflow-hidden">
        {isTableLoading ? (
          <div className="p-8 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="skeleton" style={{ height: '3.2rem', borderRadius: '4px' }} />)}
          </div>
        ) : displayedStudents.length === 0 ? (
          <div className="p-12 text-center" style={{ padding: '3.5rem 1rem' }}>
            <AlertCircle style={{ width: '2.5rem', height: '2.5rem', color: '#64748B', margin: '0 auto 0.75rem' }} />
            <p style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
              {isDriveActive
                ? `No students found matching status '${companyStatusFilter}' for ${selectedCompany?.name} - ${selectedDrive?.packageLpa} LPA`
                : 'No matching student records found'}
            </p>
            <p style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
              {isDriveActive
                ? 'Try selecting a different status filter like "All Students" or "Eligible", or clearing search text.'
                : 'Try adjusting your search criteria, clearing filters, or adding students manually / importing CSV.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>USN</th>
                  <th>Student Name & Email</th>
                  <th>Department</th>
                  <th>CGPA</th>
                  <th>Backlogs</th>
                  {isDriveActive ? (
                    <>
                      <th>Drive Eligibility</th>
                      <th>Application Status</th>
                    </>
                  ) : (
                    <>
                      <th>Verification</th>
                      <th>Placement Status</th>
                    </>
                  )}
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedStudents.map(s => {
                  const isAccountActive = (s.accountStatus || 'ACTIVE') === 'ACTIVE';
                  const usnVal = s.usn || s.USN || '—';
                  const nameVal = s.name || s.fullName || 'Student';
                  const emailVal = s.email || s.collegeEmail || '—';

                  return (
                    <tr key={s.studentId || s.id || s._id || usnVal}>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 800, color: '#1E3A5F' }}>
                          {usnVal}
                        </span>
                      </td>

                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center border border-slate-300 flex-shrink-0">
                            {nameVal.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                              {nameVal}
                              {!isAccountActive && (
                                <span style={{ fontSize: '0.625rem', padding: '0.1rem 0.35rem', borderRadius: '4px', backgroundColor: '#FEE2E2', color: '#991B1B', fontWeight: 700 }}>
                                  INACTIVE
                                </span>
                              )}
                            </p>
                            <p style={{ fontSize: '0.72rem', color: '#475569' }} className="truncate max-w-[180px]">{emailVal}</p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1E293B' }}>{s.department || s.branch}</p>
                        <p style={{ fontSize: '0.7rem', color: '#64748B' }}>Year {s.year || 4} · Sem {s.semester || s.currentSemester || 7}</p>
                      </td>

                      <td>
                        <p style={{ fontSize: '0.875rem', fontWeight: 800, color: '#0F172A' }}>{s.cgpa !== undefined ? parseFloat(s.cgpa).toFixed(2) : '0.00'}</p>
                        {s.tenthPercentage ? <p style={{ fontSize: '0.68rem', color: '#64748B' }}>10th: {s.tenthPercentage}%</p> : null}
                      </td>

                      <td>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: (s.backlogs ?? s.activeBacklogs ?? 0) > 0 ? '#DC2626' : '#16A34A',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '9999px',
                            backgroundColor: (s.backlogs ?? s.activeBacklogs ?? 0) > 0 ? '#FEE2E2' : '#DCFCE7'
                          }}
                        >
                          {(s.backlogs ?? s.activeBacklogs ?? 0)} Active
                        </span>
                      </td>

                      {/* Drive-Specific Columns OR Standard Columns */}
                      {isDriveActive ? (
                        <>
                          <td>
                            {s.eligibility === 'ELIGIBLE' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-200">
                                <CheckCircle2 style={{ width: '0.875rem', height: '0.875rem' }} /> Eligible
                              </span>
                            ) : (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
                                  <XCircle style={{ width: '0.875rem', height: '0.875rem' }} /> Not Eligible
                                </span>
                                {s.eligibilityReasons && s.eligibilityReasons.length > 0 && (
                                  <p className="text-[11px] text-red-600 mt-1 max-w-[200px] leading-tight" title={s.eligibilityReasons.join(' | ')}>
                                    {s.eligibilityReasons[0]}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>

                          <td>
                            {renderApplicationStatusBadge(s.applicationStatus)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            {s.verificationStatus === 'APPROVED' && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#15803D', padding: '0.15rem 0.5rem', borderRadius: '9999px', backgroundColor: '#DCFCE7', border: '1px solid #BBF7D0' }}>
                                Approved
                              </span>
                            )}
                            {s.verificationStatus === 'TPO_REVIEW' && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#B45309', padding: '0.15rem 0.5rem', borderRadius: '9999px', backgroundColor: '#FEF3C7', border: '1px solid #FDE68A' }}>
                                Pending / TPO Review
                              </span>
                            )}
                            {(!s.verificationStatus || s.verificationStatus === 'PENDING') && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', padding: '0.15rem 0.5rem', borderRadius: '9999px', backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0' }}>
                                Pending
                              </span>
                            )}
                          </td>

                          <td>
                            <StatusBadge status={s.placementStatus || 'Not Placed'} />
                            {['Placed', 'Selected / Offer Received', 'Selected'].includes(s.placementStatus) && s.placedCompany && (
                              <p style={{ fontSize: '0.68rem', color: '#16A34A', fontWeight: 700, marginTop: '0.2rem' }}>
                                {s.placedCompany} {s.placedPackage ? `· ₹${s.placedPackage} LPA` : ''}
                              </p>
                            )}
                          </td>
                        </>
                      )}

                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {s.verificationStatus !== 'APPROVED' && (
                            <button
                              onClick={() => handleApproveStudent(s)}
                              disabled={approvingStudentId === (s.id || s._id || s.usn || s.USN)}
                              className="btn btn-secondary btn-xs inline-flex items-center gap-1 font-bold"
                              style={{ color: '#15803D', borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' }}
                              title="Approve / Verify Student Profile"
                            >
                              <CheckCircle2 style={{ width: '0.75rem', height: '0.75rem' }} /> Approve
                            </button>
                          )}


                          <button
                            onClick={() => handleOpenEditModal(s)}
                            className="btn btn-secondary btn-xs inline-flex items-center gap-1"
                            title="Edit Student Profile"
                          >
                            <Edit style={{ width: '0.75rem', height: '0.75rem' }} /> Edit
                          </button>

                          <button
                            onClick={() => handleToggleStatus(s)}
                            className="btn btn-secondary btn-xs inline-flex items-center gap-1"
                            style={{ color: isAccountActive ? '#B45309' : '#15803D' }}
                            title={isAccountActive ? 'Deactivate Account' : 'Activate Account'}
                          >
                            {isAccountActive ? <UserX style={{ width: '0.75rem', height: '0.75rem' }} /> : <UserCheck style={{ width: '0.75rem', height: '0.75rem' }} />}
                          </button>

                          {(s.resume || s.resumeUrl) && (
                            <button
                              onClick={() => setViewingStudent(s)}
                              className="btn btn-secondary btn-xs inline-flex items-center gap-1"
                              title="View Resume"
                            >
                              <FileText style={{ width: '0.75rem', height: '0.75rem' }} /> Resume
                            </button>
                          )}

                          <button
                            onClick={() => handleDeleteStudent(s)}
                            className="btn btn-secondary btn-xs"
                            style={{ color: '#DC2626' }}
                            title="Delete Student"
                          >
                            <Trash2 style={{ width: '0.75rem', height: '0.75rem' }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal 1: Add / Edit Student Form */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={editingStudent ? `Edit Student: ${editingStudent.usn || editingStudent.USN}` : 'Add New Student'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveStudent} className="space-y-5" noValidate>

          {/* ── STUDENT INFORMATION ───────────────────────────────── */}
          <div>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Student Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Anand Kulkarni"
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">College Email *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. student@bec.ac.in"
                  value={formData.email}
                  onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Address</label>
                <textarea
                  className="input-field"
                  rows={2}
                  placeholder="House/Street, Area, City, District, State, PIN"
                  value={formData.address}
                  onChange={e => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  style={{ resize: 'vertical', minHeight: '3.5rem' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  className="input-field"
                  placeholder="e.g. 9845012345"
                  value={formData.phone}
                  onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">USN *</label>
                <input
                  type="text"
                  className="input-field uppercase"
                  placeholder="e.g. 2BA24IS001"
                  value={formData.usn}
                  onChange={e => setFormData(prev => ({ ...prev, usn: e.target.value.toUpperCase() }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department *</label>
                <select
                  className="input-field"
                  value={formData.department}
                  onChange={e => setFormData(prev => ({ ...prev, department: e.target.value }))}
                >
                  <option value="Information Science & Engineering">Information Science & Engineering (ISE)</option>
                  <option value="Computer Science & Engineering">Computer Science & Engineering (CSE)</option>
                  <option value="Artificial Intelligence & Machine Learning">Artificial Intelligence & Machine Learning (AIML)</option>
                  <option value="Electronics & Communication Engineering">Electronics & Communication Engineering (ECE)</option>
                  <option value="Electrical & Electronics Engineering">Electrical & Electronics Engineering (EEE)</option>
                  <option value="Mechanical Engineering">Mechanical Engineering (MECH)</option>
                  <option value="Civil Engineering">Civil Engineering (CIVIL)</option>
                  <option value="Biotechnology">Biotechnology (BT)</option>
                </select>
              </div>

            </div>
          </div>

          {/* ── ACADEMIC INFORMATION ──────────────────────────────── */}
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Academic Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Current CGPA <span style={{ color: '#94A3B8' }}>(0 – 10)</span></label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="e.g. 8.50"
                  value={formData.cgpa}
                  onChange={e => setFormData(prev => ({ ...prev, cgpa: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">10th Percentage <span style={{ color: '#94A3B8' }}>(%)</span></label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="e.g. 85.0"
                  value={formData.tenthPercentage}
                  onChange={e => setFormData(prev => ({ ...prev, tenthPercentage: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">12th % / Diploma GPA <span style={{ color: '#94A3B8' }}>(%)</span></label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="e.g. 85.0"
                  value={formData.twelfthPercentage}
                  onChange={e => setFormData(prev => ({ ...prev, twelfthPercentage: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Active Backlogs</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder='e.g. No, Zero, Yes'
                  value={formData.activeBacklogsText}
                  onChange={e => setFormData(prev => ({ ...prev, activeBacklogsText: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Number of Active Backlogs</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="input-field"
                  placeholder="e.g. 0"
                  value={formData.activeBacklogs}
                  onChange={e => setFormData(prev => ({ ...prev, activeBacklogs: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Any Academic Gap
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder='e.g. No, 1 Year'
                  value={formData.academicGap}
                  onChange={e => setFormData(prev => ({ ...prev, academicGap: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Semester</label>
                <select
                  className="input-field"
                  value={formData.semester}
                  onChange={e => setFormData(prev => ({ ...prev, semester: e.target.value }))}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                    <option key={sem} value={String(sem)}>Semester {sem}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Academic Year</label>
                <select
                  className="input-field"
                  value={formData.year}
                  onChange={e => setFormData(prev => ({ ...prev, year: e.target.value }))}
                >
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year (Final Year)</option>
                </select>
              </div>

            </div>
          </div>

          {/* ── RESUME ───────────────────────────────────────────── */}
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Resume
            </h4>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Resume Link / URL <span style={{ color: '#94A3B8' }}>(if ready)</span></label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. https://drive.google.com/file/..."
                value={formData.resume}
                onChange={e => setFormData(prev => ({ ...prev, resume: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200" style={{ borderColor: '#E2E8F0' }}>
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="btn btn-secondary btn-sm"
              disabled={submitting}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={submitting}
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              {submitting ? 'Saving…' : (editingStudent ? 'Save Changes' : 'Create Student Account')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Import Validation & Preview Table Dialog */}
      <Modal
        isOpen={showImportModal}
        onClose={() => { setShowImportModal(false); setPreviewRecords([]); }}
        title={previewRecords.length === 0 ? "Import Students (CSV / Excel)" : "Import Students - Validation & Interactive Preview"}
        maxWidth="max-w-5xl"
      >
        {previewRecords.length === 0 ? (
          <div className="space-y-4">
            <div style={{ padding: '0.875rem', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.78rem', color: '#334155' }}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.85rem' }}>Batch Import Student Dataset</p>
                <button
                  type="button"
                  onClick={handleDownloadSampleCSV}
                  className="btn btn-secondary btn-xs inline-flex items-center gap-1.5"
                  style={{ fontSize: '0.72rem', color: '#1E3A5F' }}
                >
                  <FileSpreadsheet style={{ width: '0.875rem', height: '0.875rem' }} /> Download Sample CSV Template
                </button>
              </div>
              <p style={{ color: '#475569', lineHeight: 1.5, marginBottom: '0.5rem' }}>
                Upload student records in <strong>CSV or Excel format (.xlsx / .xls)</strong>. The system will automatically parse headers, validate fields, detect duplicates, and generate an interactive preview table.
              </p>
              <p style={{ fontFamily: 'monospace', color: '#1E3A5F', fontSize: '0.72rem' }}>
                Expected Columns: USN, Name, Email, Phone, Department, Branch, Year, Semester, CGPA, 10th Percentage, 12th/Diploma Percentage, Backlogs, Skills
              </p>
            </div>

            <label className="flex flex-col items-center justify-center p-10 border-2 border-dashed rounded-lg cursor-pointer transition-colors text-center hover:bg-slate-50" style={{ borderColor: '#CBD5E1' }}>
              <Upload style={{ width: '2.5rem', height: '2.5rem', color: '#1E3A5F', marginBottom: '0.75rem' }} />
              <p style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#0F172A' }}>
                {importing ? 'Processing and Validating Records…' : 'Click or Drag & Drop CSV / Excel (.xlsx / .xls) File'}
              </p>
              <p style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.25rem' }}>Select 1 or multiple files to generate interactive preview table</p>
              <input type="file" accept=".csv,.xlsx,.xls,.tsv,.json" multiple onChange={handleFileSelectForImport} className="hidden" disabled={importing} />
            </label>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top Bar inside Import Modal */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-lg border" style={{ backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' }}>
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A' }}>
                  Batch Import Summary
                </p>
                <div className="flex items-center gap-3 mt-1" style={{ fontSize: '0.75rem' }}>
                  <span>Total parsed: <strong>{previewRecords.length}</strong></span>
                  <span className="text-green-700 font-bold flex items-center gap-1">
                    <CheckCircle2 style={{ width: '0.875rem', height: '0.875rem' }} /> Valid: {validPreviewCount}
                  </span>
                  {invalidPreviewCount > 0 && (
                    <span className="text-red-700 font-bold flex items-center gap-1">
                      <XCircle style={{ width: '0.875rem', height: '0.875rem' }} /> Invalid: {invalidPreviewCount}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSampleCSV}
                  className="btn btn-secondary btn-xs inline-flex items-center gap-1"
                  style={{ fontSize: '0.72rem', color: '#1E3A5F' }}
                >
                  <FileSpreadsheet style={{ width: '0.875rem', height: '0.875rem' }} /> Download Sample CSV
                </button>
                <label className="btn btn-secondary btn-xs inline-flex items-center gap-1 cursor-pointer">
                  <Upload style={{ width: '0.75rem', height: '0.75rem' }} /> Re-select File
                  <input type="file" accept=".csv,.xlsx,.xls,.tsv,.json" multiple onChange={handleFileSelectForImport} className="hidden" />
                </label>
              </div>
            </div>

            {/* Interactive Preview Table */}
            <div className="max-h-96 overflow-y-auto border rounded-lg" style={{ borderColor: '#CBD5E1' }}>
              <table className="tbl text-xs">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>USN</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Dept</th>
                    <th>CGPA</th>
                    <th>Backlogs</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRecords.map((item, idx) => {
                    const { record, isValid, errors, isExistingInDb } = item;
                    return (
                      <tr
                        key={idx}
                        style={{
                          backgroundColor: !isValid ? '#FEF2F2' : (isExistingInDb ? '#FFFBEB' : '#FFFFFF')
                        }}
                      >
                        <td>
                          {isValid ? (
                            <span className="inline-flex items-center gap-1 text-green-700 font-bold text-xs">
                              <CheckCircle2 style={{ width: '0.875rem', height: '0.875rem' }} />
                              {isExistingInDb ? (
                                <span className="inline-flex items-center gap-1 text-amber-700 font-bold text-xs" title="Already exists in database, will be skipped to prevent duplicates">
                                  <AlertTriangle style={{ width: '0.875rem', height: '0.875rem' }} />
                                  Exists in DB (Skip)
                                </span>
                              ) : (
                                'Valid'
                              )}
                            </span>
                          ) : (
                            <div className="text-red-700 font-bold text-xs">
                              <div className="flex items-center gap-1">
                                <XCircle style={{ width: '0.875rem', height: '0.875rem' }} /> Invalid
                              </div>
                              <p style={{ fontSize: '0.65rem', fontWeight: 500, color: '#991B1B' }}>
                                {errors.join('; ')}
                              </p>
                            </div>
                          )}
                        </td>

                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{record.usn || '—'}</td>
                        <td style={{ fontWeight: 600 }}>{record.name || '—'}</td>
                        <td>{record.email || '—'}</td>
                        <td>{record.department || '—'}</td>
                        <td style={{ fontWeight: 700 }}>{record.cgpa || 0}</td>
                        <td>{record.backlogs || 0}</td>

                        <td className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditPreview(idx)}
                              className="btn btn-secondary btn-xs"
                              title="Edit Record"
                            >
                              <Edit style={{ width: '0.75rem', height: '0.75rem' }} /> Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemovePreviewRecord(idx)}
                              className="btn btn-secondary btn-xs"
                              style={{ color: '#DC2626' }}
                              title="Remove Record"
                            >
                              <X style={{ width: '0.75rem', height: '0.75rem' }} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Action buttons inside import modal */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200" style={{ borderColor: '#E2E8F0' }}>
              <p style={{ fontSize: '0.72rem', color: '#64748B' }}>
                * Secure random temporary passwords are generated for newly imported students and credentials can be downloaded. Existing students are skipped.
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setShowImportModal(false); setPreviewRecords([]); }}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={validPreviewCount === 0 || importing}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                  style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
                >
                  <Check style={{ width: '0.875rem', height: '0.875rem' }} />
                  {importing ? 'Importing to MongoDB…' : `Import ${validPreviewCount} Valid Students`}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal 3: Edit Preview Row Item Modal */}
      {editingPreviewIndex !== null && (
        <Modal
          isOpen={true}
          onClose={() => setEditingPreviewIndex(null)}
          title={`Correct Preview Record (Row ${editingPreviewIndex + 1})`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSavePreviewEdit} className="space-y-3" noValidate>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">USN *</label>
              <input
                type="text"
                className="input-field uppercase"
                value={previewFormData.usn}
                onChange={e => setPreviewFormData({ ...previewFormData, usn: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Student Name *</label>
              <input
                type="text"
                className="input-field"
                value={previewFormData.name}
                onChange={e => setPreviewFormData({ ...previewFormData, name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                className="input-field"
                value={previewFormData.email}
                onChange={e => setPreviewFormData({ ...previewFormData, email: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
              <select
                className="input-field"
                value={previewFormData.department}
                onChange={e => setPreviewFormData({ ...previewFormData, department: e.target.value })}
              >
                <option value="Information Science & Engineering">Information Science & Engineering</option>
                <option value="Computer Science & Engineering">Computer Science & Engineering</option>
                <option value="Artificial Intelligence & Machine Learning">Artificial Intelligence & Machine Learning</option>
                <option value="Electronics & Communication Engineering">Electronics & Communication Engineering</option>
                <option value="Electrical & Electronics Engineering">Electrical & Electronics Engineering</option>
                <option value="Mechanical Engineering">Mechanical Engineering</option>
                <option value="Civil Engineering">Civil Engineering</option>
                <option value="Biotechnology">Biotechnology</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">CGPA</label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  value={previewFormData.cgpa}
                  onChange={e => setPreviewFormData({ ...previewFormData, cgpa: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Backlogs</label>
                <input
                  type="number"
                  className="input-field"
                  value={previewFormData.backlogs}
                  onChange={e => setPreviewFormData({ ...previewFormData, backlogs: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setEditingPreviewIndex(null)} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" style={{ backgroundColor: '#1E3A5F' }}>
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}


      {/* Resume Viewer */}
      <ResumeViewer isOpen={!!viewingStudent} onClose={() => setViewingStudent(null)} student={viewingStudent} />
    </div>
  );
}
