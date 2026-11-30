import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import {
  User, BookOpen, FileText, Upload, Save, Plus, X, ExternalLink,
  ShieldCheck, Lock, CheckCircle, AlertCircle, Phone, Mail, MapPin,
  Globe, Loader2, Download, Trash2, Edit
} from 'lucide-react';
import ResumeViewer, { parseResumeDocument } from '../../components/ResumeViewer';
import StatusBadge from '../../components/StatusBadge';

function Section({ title, icon: Icon, badge, children }) {
  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-surface-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-50 text-primary-700 rounded-lg flex items-center justify-center font-bold">
            <Icon className="w-4 h-4 text-primary-700" />
          </div>
          <h3 className="section-title text-ink font-semibold">{title}</h3>
        </div>
        {badge}
      </div>
      {children}
    </div>
  );
}

function ReadOnlyField({ label, value, subtext }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </label>
        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#92400E', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', padding: '0.125rem 0.5rem', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <Lock style={{ width: '0.625rem', height: '0.625rem' }} />
          Verified Record
        </span>
      </div>
      <div
        style={{
          width: '100%',
          padding: '0.625rem 0.75rem',
          backgroundColor: '#F1F5F9',
          border: '1.5px solid #CBD5E1',
          borderRadius: '6px',
          color: '#0F172A',
          fontWeight: 700,
          fontSize: '0.875rem',
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.03)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'default'
        }}
      >
        <span className="truncate">{value || '—'}</span>
      </div>
      {subtext && <p style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.125rem' }}>{subtext}</p>}
    </div>
  );
}

function EditableField({ label, required, children, helper }) {
  return (
    <div className="space-y-1.5">
      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        <span>
          {label}
          {required && <span style={{ color: '#DC2626', marginLeft: '0.25rem' }}>*</span>}
        </span>
      </label>
      {children}
      {helper && <p style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.125rem' }}>{helper}</p>}
    </div>
  );
}

export default function StudentProfile() {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useNotifications();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showResume, setShowResume] = useState(false);
  const [newSkill, setNewSkill] = useState('');

  // Verified Institutional Profile State (Read-Only)
  const [institutionalData, setInstitutionalData] = useState({
    name: '',
    usn: '',
    collegeEmail: '',
    department: '',
    batch: '',
    currentSemester: '',
    cgpa: 0,
    backlogs: 0,
    tenthPercentage: 0,
    twelfthPercentage: 0,
    diplomaPercentage: 0,
    placementStatus: 'NOT_PLACED',
    placedCompany: '',
    placedRole: '',
    placedPackage: 0,
    placedSlot: 0,
    avatar: ''
  });

  // Candidate Contact & Personal State (Editable)
  const [editableData, setEditableData] = useState({
    phone: '',
    studentMobile: '',
    parentMobile: '',
    personalEmail: '',
    gender: 'Male',
    dob: '',
    bio: '',
    linkedin: '',
    github: '',
    portfolioUrl: '',
    houseBuilding: '',
    street: '',
    townCity: '',
    district: '',
    state: 'Karnataka',
    pincode: '',
    nativePlace: '',
    skills: []
  });

  // Resume State
  const [resumeData, setResumeData] = useState({
    resumeName: '',
    resumeUrl: '',
    resumeFileSize: 0,
    resumeUpdatedAt: null
  });

  // Fetch full student record from backend
  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await api.getStudentMe();
      if (res.success && res.student) {
        const s = res.student;

        // Set Verified Institutional Fields (Read-Only)
        setInstitutionalData({
          name: s.fullName || s.name || user?.name || '',
          usn: s.usn || s.USN || user?.usn || '',
          collegeEmail: s.collegeEmail || s.email || user?.email || '',
          department: s.department || 'Information Science & Engineering',
          batch: s.batch || s.passoutYear || 2028,
          currentSemester: s.currentSemester || s.semester || 7,
          cgpa: s.cgpa ?? 0,
          backlogs: s.backlogs ?? s.activeBacklogs ?? 0,
          tenthPercentage: s.tenthPercentage ?? 0,
          twelfthPercentage: s.twelfthPercentage ?? 0,
          diplomaPercentage: s.diplomaPercentage ?? 0,
          placementStatus: s.placementStatus || 'NOT_PLACED',
          placedCompany: s.placedCompany || '',
          placedRole: s.placedRole || '',
          placedPackage: s.placedPackage || 0,
          placedSlot: s.placedSlot || 0,
          avatar: s.avatar || user?.avatar || '',
          verificationStatus: s.verificationStatus || 'APPROVED',
          verificationScore: s.verificationScore || 100,
          mismatchFields: s.mismatchFields || []
        });

        // Set Candidate Personal & Contact Fields (Editable)
        const addr = s.permanentAddress || {};
        const native = s.nativePlace || {};
        setEditableData({
          phone: s.phone || s.studentMobile || '',
          studentMobile: s.studentMobile || s.phone || '',
          parentMobile: s.parentMobile || '',
          personalEmail: s.personalEmail || s.alternativeEmail || '',
          gender: s.gender || 'Male',
          dob: s.dob || '',
          bio: s.bio || '',
          linkedin: s.linkedin || '',
          github: s.github || '',
          portfolioUrl: s.portfolioUrl || '',
          houseBuilding: addr.houseBuilding || '',
          street: addr.street || '',
          townCity: addr.townCity || '',
          district: addr.district || '',
          state: addr.state || 'Karnataka',
          pincode: addr.pincode || '',
          nativePlace: native.nativePlace || '',
          skills: Array.isArray(s.skills) ? s.skills : []
        });

        // Set Resume metadata
        const rawResume = (s.resumeUrl || s.resume || '').trim();
        const defaultName = rawResume.includes('drive.google.com')
          ? 'Aishwarya_Shettar_Resume.pdf'
          : (s.resumeName || 'Resume.pdf');

        setResumeData({
          resumeName: s.resumeName || defaultName,
          resumeUrl: rawResume || (s._id ? `/api/students/${s._id}/resume` : ''),
          resumeFileSize: s.resumeFileSize || 0,
          resumeUpdatedAt: s.resumeUpdatedAt || null
        });
      }
    } catch (err) {
      console.error('Failed to load student profile:', err);
      showToast('Error', 'Failed to retrieve profile data from server.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const setEdit = (key, val) => {
    setEditableData(prev => ({ ...prev, [key]: val }));
  };

  const addSkill = () => {
    const s = newSkill.trim();
    if (s && !editableData.skills.includes(s)) {
      setEdit('skills', [...editableData.skills, s]);
      setNewSkill('');
    }
  };

  const removeSkill = (skillToRemove) => {
    setEdit('skills', editableData.skills.filter(s => s !== skillToRemove));
  };

  // Save candidate personal / contact details
  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      // Package ONLY allowed editable personal fields
      const payload = {
        phone: editableData.phone,
        studentMobile: editableData.phone,
        parentMobile: editableData.parentMobile,
        personalEmail: editableData.personalEmail,
        gender: editableData.gender,
        dob: editableData.dob,
        bio: editableData.bio,
        linkedin: editableData.linkedin,
        github: editableData.github,
        portfolioUrl: editableData.portfolioUrl,
        skills: editableData.skills,
        permanentAddress: {
          houseBuilding: editableData.houseBuilding,
          street: editableData.street,
          townCity: editableData.townCity,
          district: editableData.district,
          state: editableData.state,
          pincode: editableData.pincode
        },
        nativePlace: {
          nativePlace: editableData.nativePlace,
          district: editableData.district,
          state: editableData.state
        }
      };

      const res = await api.updateStudentMe(payload);
      if (res.success) {
        showToast('Profile Updated', 'Your contact and personal details have been saved successfully.', 'success');
        if (updateUserProfile) {
          updateUserProfile({
            ...user,
            phone: editableData.phone,
            skills: editableData.skills
          });
        }
      } else {
        showToast('Update Failed', res.message || 'Unable to update profile.', 'error');
      }
    } catch (err) {
      showToast('Error', err.message || 'Failed to save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };


  // Upload or Replace Resume File
  const handleResumeFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation: Max 5MB
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      showToast('File Too Large', 'Resume file size must be less than 5 MB.', 'error');
      return;
    }

    // Client-side validation: Allowed extensions
    const allowed = ['.pdf', '.doc', '.docx'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = allowed.some(ext => lowerName.endsWith(ext));
    if (!hasValidExt) {
      showToast('Invalid Format', 'Only PDF, DOC, and DOCX documents are accepted.', 'error');
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result;
        const uploadPayload = {
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'application/pdf',
          fileData: base64Data
        };

        const res = await api.uploadResume(uploadPayload);
        if (res.success) {
          setResumeData({
            resumeName: res.resumeName || file.name,
            resumeUrl: res.resumeUrl || `/api/students/me/resume`,
            resumeFileSize: res.fileSize || file.size,
            resumeUpdatedAt: res.updatedAt || new Date()
          });
          showToast('Resume Saved', `${file.name} uploaded successfully.`, 'success');
        } else {
          showToast('Upload Failed', res.message || 'Server rejected file upload.', 'error');
        }
      } catch (err) {
        showToast('Upload Error', err.message || 'Failed to upload resume.', 'error');
      } finally {
        setUploading(false);
      }
    };
    reader.onerror = () => {
      setUploading(false);
      showToast('File Read Error', 'Failed to read the selected file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  // Format file size helper
  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-16 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
        <p className="text-sm font-medium text-ink-500">Loading student profile & records…</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn pb-12">

      {/* Profile Header Card */}
      <div className="card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 bg-white border border-surface-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary-700 to-primary-900 text-white flex items-center justify-center font-bold text-xl shadow-sm border border-primary-600/30">
              {institutionalData.name ? institutionalData.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'ST'}
            </div>
            {institutionalData.placementStatus === 'PLACED' && (
              <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-success-500 rounded-full border-2 border-white flex items-center justify-center" title="Verified Placed Student">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
              </span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A' }}>{institutionalData.name}</h2>
              <span className="font-mono text-xs px-2.5 py-0.5 rounded font-bold" style={{ backgroundColor: '#F1F5F9', color: '#0F172A', border: '1.5px solid #CBD5E1' }}>
                {institutionalData.usn}
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#334155', marginTop: '0.25rem' }}>{institutionalData.department}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <StatusBadge status={institutionalData.placementStatus} />
              
              {/* Verification Status Badge */}
              {institutionalData.verificationStatus === 'APPROVED' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-success-50 text-success-700 border border-success-200">
                  <CheckCircle className="w-3.5 h-3.5 text-success-600" />
                  Verified ({institutionalData.verificationScore || 100}%)
                </span>
              )}
              {institutionalData.verificationStatus === 'TPO_REVIEW' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  TPO Review Pending
                </span>
              )}

              {institutionalData.placementStatus === 'PLACED' && institutionalData.placedCompany && (
                <span className="text-xs text-ink-600 font-medium">
                  @ {institutionalData.placedCompany} — ₹{institutionalData.placedPackage} LPA
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="btn btn-primary btn-md flex-shrink-0 self-stretch sm:self-auto flex items-center justify-center gap-2 shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Changes…
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Changes
            </>
          )}
        </button>
      </div>

      {/* Verified Institutional Records Notice */}
      <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3">
        <Lock className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 leading-relaxed">
          <p className="font-semibold text-amber-950">Verified Institutional Academic Records</p>
          <p className="mt-0.5 text-amber-800">
            Identity (USN, Name), College Email, Department, CGPA, Backlogs, and Placement records are institutional records verified and governed directly by the Basaveshwar Engineering College Training & Placement Cell. Students cannot modify these fields. For academic or record inquiries, please contact the TPO Office.
          </p>
        </div>
      </div>

      {/* 1. Academic & Identity Section (READ-ONLY) */}
      <Section
        title="Academic & Identity Records"
        icon={BookOpen}
        badge={
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full border border-amber-300">
            <Lock className="w-3 h-3" />
            Institutional (Read-Only)
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <ReadOnlyField label="Full Name" value={institutionalData.name} />
          <ReadOnlyField label="University Seat Number (USN)" value={institutionalData.usn} />
          <ReadOnlyField label="Official College Email" value={institutionalData.collegeEmail} subtext="Official BEC institutional mail" />
          <ReadOnlyField label="Department / Branch" value={institutionalData.department} />
          <ReadOnlyField label="Graduation Batch" value={`Class of ${institutionalData.batch}`} />
          <ReadOnlyField label="Current Semester" value={`Semester ${institutionalData.currentSemester}`} />
          <ReadOnlyField label="Cumulative CGPA" value={`${institutionalData.cgpa} / 10.00`} />
          <ReadOnlyField label="Active Backlogs" value={`${institutionalData.backlogs} Backlog(s)`} />
          <ReadOnlyField label="10th Standard Marks" value={`${institutionalData.tenthPercentage}%`} />
          <ReadOnlyField label="12th / Diploma Marks" value={`${institutionalData.twelfthPercentage || institutionalData.diplomaPercentage}%`} />
          <ReadOnlyField label="Placement Status" value={institutionalData.placementStatus} />
          <ReadOnlyField
            label="Placement Offer"
            value={institutionalData.placedCompany ? `${institutionalData.placedCompany} (₹${institutionalData.placedPackage} LPA)` : 'None'}
          />
        </div>
      </Section>

      {/* 2. Personal & Contact Information (EDITABLE) */}
      {(() => {
        const isEditingPermitted = true;
        const inputStyle = {
          color: '#0F172A',
          backgroundColor: '#FFFFFF',
          borderColor: '#475569',
          borderWidth: '1.5px',
          fontWeight: 600,
          fontSize: '0.875rem'
        };

        return (
          <Section
            title="Personal & Contact Information"
            icon={User}
            badge={
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border text-emerald-800 bg-emerald-50 border-emerald-300">
                <CheckCircle className="w-3 h-3 text-emerald-600" />
                Candidate Editable
              </span>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <EditableField label="Mobile Phone" required helper="Primary mobile number for placement alerts">
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="tel"
                    className="input-field pl-9"
                    style={inputStyle}
                    value={editableData.phone}
                    onChange={e => setEdit('phone', e.target.value)}
                    placeholder="e.g. 6361746658"
                    disabled={!isEditingPermitted}
                    required
                  />
                </div>
              </EditableField>

              <EditableField label="Parent / Guardian Mobile" helper="Emergency and parent communication contact">
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="tel"
                    className="input-field pl-9"
                    style={inputStyle}
                    value={editableData.parentMobile}
                    onChange={e => setEdit('parentMobile', e.target.value)}
                    placeholder="e.g. 9845012345"
                    disabled={!isEditingPermitted}
                  />
                </div>
              </EditableField>

              <EditableField label="Personal / Alternative Email" helper="Non-college personal communication email">
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="email"
                    className="input-field pl-9"
                    style={inputStyle}
                    value={editableData.personalEmail}
                    onChange={e => setEdit('personalEmail', e.target.value)}
                    placeholder="student.personal@gmail.com"
                    disabled={!isEditingPermitted}
                  />
                </div>
              </EditableField>

              <EditableField label="Gender">
                <select
                  className="input-field"
                  style={inputStyle}
                  value={editableData.gender}
                  onChange={e => setEdit('gender', e.target.value)}
                  disabled={!isEditingPermitted}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </EditableField>

              <EditableField label="Date of Birth">
                <input
                  type="date"
                  className="input-field"
                  style={inputStyle}
                  value={editableData.dob}
                  onChange={e => setEdit('dob', e.target.value)}
                  disabled={!isEditingPermitted}
                />
              </EditableField>

              <EditableField label="Native Place / Hometown">
                <input
                  type="text"
                  className="input-field"
                  style={inputStyle}
                  value={editableData.nativePlace}
                  onChange={e => setEdit('nativePlace', e.target.value)}
                  placeholder="e.g. Bagalkote, Karnataka"
                  disabled={!isEditingPermitted}
                />
              </EditableField>
            </div>

            {/* Professional Links */}
            <div className="pt-2 border-t border-surface-200">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">Portfolio & Social Profiles</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <EditableField label="LinkedIn Profile">
                  <input
                    type="url"
                    className="input-field text-xs font-mono"
                    style={inputStyle}
                    value={editableData.linkedin}
                    onChange={e => setEdit('linkedin', e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    disabled={!isEditingPermitted}
                  />
                </EditableField>

                <EditableField label="GitHub Profile">
                  <input
                    type="url"
                    className="input-field text-xs font-mono"
                    style={inputStyle}
                    value={editableData.github}
                    onChange={e => setEdit('github', e.target.value)}
                    placeholder="https://github.com/username"
                    disabled={!isEditingPermitted}
                  />
                </EditableField>

                <EditableField label="Portfolio Website">
                  <input
                    type="url"
                    className="input-field text-xs font-mono"
                    style={inputStyle}
                    value={editableData.portfolioUrl}
                    onChange={e => setEdit('portfolioUrl', e.target.value)}
                    placeholder="https://myportfolio.dev"
                    disabled={!isEditingPermitted}
                  />
                </EditableField>
              </div>
            </div>

            {/* Bio / Career Objective */}
            <div className="pt-2 border-t border-surface-200">
              <EditableField label="Career Objective / Professional Summary" helper="Brief summary displayed to visiting campus recruiters">
                <textarea
                  rows={2}
                  className="input-field text-sm"
                  style={inputStyle}
                  value={editableData.bio}
                  onChange={e => setEdit('bio', e.target.value)}
                  disabled={!isEditingPermitted}
                  placeholder="Passionate Information Science student with strong problem solving skills."
                />
              </EditableField>
            </div>

            {/* Permanent Address */}
            <div className="pt-2 border-t border-surface-200">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">Permanent Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <EditableField label="House / Street / Area">
                    <input
                      type="text"
                      className="input-field"
                      style={inputStyle}
                      value={editableData.street || editableData.houseBuilding}
                      onChange={e => {
                        setEdit('street', e.target.value);
                        setEdit('houseBuilding', e.target.value);
                      }}
                      disabled={!isEditingPermitted}
                      placeholder="e.g. C B S Nagar, Karatagi, Koppal Dist"
                    />
                  </EditableField>
                </div>
                <EditableField label="Town / City">
                  <input
                    type="text"
                    className="input-field"
                    style={inputStyle}
                    value={editableData.townCity}
                    onChange={e => setEdit('townCity', e.target.value)}
                    disabled={!isEditingPermitted}
                    placeholder="Karatagi"
                  />
                </EditableField>
                <EditableField label="District">
                  <input
                    type="text"
                    className="input-field"
                    style={inputStyle}
                    value={editableData.district}
                    onChange={e => setEdit('district', e.target.value)}
                    disabled={!isEditingPermitted}
                    placeholder="Koppal"
                  />
                </EditableField>
                <EditableField label="State">
                  <input
                    type="text"
                    className="input-field"
                    style={inputStyle}
                    value={editableData.state}
                    onChange={e => setEdit('state', e.target.value)}
                    disabled={!isEditingPermitted}
                    placeholder="Karnataka"
                  />
                </EditableField>
                <EditableField label="Pincode">
                  <input
                    type="text"
                    className="input-field font-mono"
                    style={inputStyle}
                    value={editableData.pincode}
                    onChange={e => setEdit('pincode', e.target.value)}
                    disabled={!isEditingPermitted}
                    placeholder="583229"
                  />
                </EditableField>
              </div>
            </div>
          </Section>
        );
      })()}

      {/* 3. Technical Skills Section (EDITABLE) */}
      <Section
        title="Technical Skills"
        icon={BookOpen}
        badge={
          <span className="text-xs text-ink-400 font-medium">
            {editableData.skills.length} skills listed
          </span>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-ink-500">
            Add programming languages, frameworks, developer tools, and database proficiencies to showcase on job applications.
          </p>

          <div className="flex flex-wrap gap-2 min-h-[36px] p-2.5 bg-surface-50 rounded-lg border border-surface-200">
            {editableData.skills.length === 0 && (
              <span className="text-xs text-ink-400 italic">No technical skills added yet. Type below and press Enter.</span>
            )}
            {editableData.skills.map((skill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary-100/70 text-primary-800 text-xs font-semibold rounded-md border border-primary-200 shadow-2xs"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="text-primary-600 hover:text-danger-600 transition-colors p-0.5 rounded"
                  title={`Remove ${skill}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              className="input-field flex-1"
              placeholder="e.g. Python, React, Spring Boot, MySQL, Docker…"
              value={newSkill}
              onChange={e => setNewSkill(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
            />
            <button
              type="button"
              onClick={addSkill}
              className="btn btn-secondary btn-sm flex items-center gap-1.5 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Skill
            </button>
          </div>
        </div>
      </Section>

      {/* 4. Resume Management (UPLOAD & REPLACE OWN RESUME) */}
      <Section
        title="Resume & Placement Documents"
        icon={FileText}
        badge={
          <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full border border-primary-200">
            Max 5 MB · PDF / DOCX
          </span>
        }
      >
        <div className="p-5 bg-surface-50 rounded-xl border border-surface-200 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0 border border-primary-200/80 shadow-2xs">
                <FileText className="w-6 h-6 text-primary-700" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-ink truncate">
                    {resumeData.resumeName || 'No resume uploaded yet'}
                  </p>
                  {resumeData.resumeName && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                      <CheckCircle className="w-2.5 h-2.5" />
                      Active Resume
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-400 mt-0.5">
                  {resumeData.resumeName
                    ? `${formatFileSize(resumeData.resumeFileSize)} · Secured in BEC Placement Cloud`
                    : 'Upload your verified resume (PDF or DOCX format, up to 5 MB)'}
                </p>
                {resumeData.resumeUpdatedAt && (
                  <p className="text-[11px] text-ink-400 mt-0.5">
                    Last updated: {new Date(resumeData.resumeUpdatedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto">
              {resumeData.resumeUrl && (
                <>
                  <a
                    href={parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm flex-1 sm:flex-initial flex items-center justify-center gap-1.5 font-bold"
                    style={{ backgroundColor: '#FFFFFF', color: '#0F172A', border: '1.5px solid #475569' }}
                    title="Open Current Resume"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowResume(true)}
                    className="btn btn-secondary btn-sm flex-1 sm:flex-initial flex items-center justify-center gap-1.5 font-bold"
                    style={{ backgroundColor: '#FFFFFF', color: '#1E3A5F', border: '1.5px solid #94A3B8' }}
                  >
                    Preview Modal
                  </button>
                  <a
                    href={parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).downloadUrl}
                    target={parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).isGoogleDrive ? '_blank' : '_self'}
                    rel="noopener noreferrer"
                    download={resumeData.resumeName || 'Resume.pdf'}
                    className="btn btn-secondary btn-sm flex-1 sm:flex-initial flex items-center justify-center gap-1.5 font-bold"
                    style={{ backgroundColor: '#F8FAFC', color: '#0F172A', border: '1.5px solid #CBD5E1' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                </>
              )}

              {/* Replace Resume Button */}
              <label
                className="btn btn-sm flex-1 sm:flex-initial flex items-center justify-center gap-1.5 cursor-pointer shadow-sm font-bold"
                style={{ backgroundColor: '#1E3A5F', color: '#FFFFFF', border: '1px solid #1E3A5F' }}
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Uploading…
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    {resumeData.resumeUrl ? 'Replace Resume' : 'Upload Resume'}
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  disabled={uploading}
                  onChange={handleResumeFileSelect}
                  className="hidden"
                />
              </label>
            </div>
          </div>


          {/* Embedded Document Preview directly inside Profile */}
          {resumeData.resumeUrl && (
            <div className="mt-4 border border-slate-300 rounded-xl overflow-hidden shadow-xs bg-white">
              <div className="flex items-center justify-between p-3 bg-slate-100 border-b border-slate-300">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1E3A5F]" />
                  <span className="font-bold text-xs text-[#0F172A] uppercase tracking-wider">
                    Resume Document Preview {parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).isGoogleDrive && '(Google Drive)'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-xs btn-secondary font-bold text-xs inline-flex items-center gap-1"
                    style={{ backgroundColor: '#FFFFFF', color: '#1E3A5F', border: '1px solid #94A3B8' }}
                  >
                    <ExternalLink className="w-3 h-3" /> Open in New Tab
                  </a>
                </div>
              </div>
              <div className="relative w-full" style={{ height: '480px', backgroundColor: '#525659' }}>
                <iframe
                  src={parseResumeDocument(resumeData.resumeUrl, resumeData.resumeName).previewUrl}
                  title="Student Active Resume Document Preview"
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          )}

          <div className="p-3 bg-white rounded-lg border border-surface-200 text-xs text-ink-600 font-medium flex items-center justify-between">
            <span>
              ℹ️ Your active resume document is automatically attached to eligible campus placement drive applications.
            </span>
          </div>
        </div>
      </Section>

      {/* Resume Viewer Modal */}
      <ResumeViewer
        isOpen={showResume}
        onClose={() => setShowResume(false)}
        student={{
          name: institutionalData.name,
          usn: institutionalData.usn,
          department: institutionalData.department,
          cgpa: institutionalData.cgpa,
          backlogs: institutionalData.backlogs,
          placementStatus: institutionalData.placementStatus,
          placedCompany: institutionalData.placedCompany,
          skills: editableData.skills,
          resumeName: resumeData.resumeName,
          resumeUrl: resumeData.resumeUrl || `/api/students/me/resume`
        }}
      />
    </div>
  );
}
