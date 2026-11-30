import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import ResumeViewer from '../../components/ResumeViewer';
import DriveTrackingModal from '../../components/DriveTrackingModal';
import {
  Briefcase, Plus, Trash2, Users, CheckCircle2, XCircle, AlertCircle, Award, Edit3
} from 'lucide-react';

const BRANCHES = [
  'Information Science & Engineering',
  'Computer Science & Engineering',
  'Electronics & Communication Engineering',
  'Electrical & Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & Machine Learning',
];

function DriveFormModal({ isOpen, onClose, editingId, initialData, onSubmit }) {
  const [formData, setFormData] = useState(initialData);
  useEffect(() => { setFormData(initialData); }, [initialData, isOpen]);

  const set = (k, v) => {
    setFormData(prev => {
      const next = { ...prev, [k]: v };
      // Auto-suggest slot when package changes
      if (k === 'packageLpa' && v !== '' && !isNaN(parseFloat(v))) {
        const lpa = parseFloat(v);
        if (lpa >= 8) { next.slot = 1; next.slotLabel = 'Super Dream'; }
        else if (lpa >= 5.5) { next.slot = 2; next.slotLabel = 'Dream'; }
        else if (lpa >= 3.0) { next.slot = 3; next.slotLabel = 'Standard'; }
        else { next.slot = 4; next.slotLabel = 'Core / Product'; }
      }
      return next;
    });
  };

  const toggleBranch = (b) => {
    const exists = formData.eligibleBranches.includes(b);
    set('eligibleBranches', exists
      ? formData.eligibleBranches.filter(x => x !== b)
      : [...formData.eligibleBranches, b]);
  };

  const SLOT_OPTIONS = [
    { value: 1, label: 'Slot 1 — Super Dream (CTC ≥ ₹8 LPA)' },
    { value: 2, label: 'Slot 2 — Dream (₹5.5–7.99 LPA)' },
    { value: 3, label: 'Slot 3 — Standard (₹3–5.49 LPA)' },
    { value: 4, label: 'Slot 4 — Core / Product (Any CTC)' },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}
      title={editingId ? 'Edit Placement Drive' : 'Create New Placement Drive'}
      maxWidth="max-w-3xl">
      <form onSubmit={handleSubmit} className="space-y-4">

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="input-label">Company Name *</label>
            <input type="text" className="input-field" placeholder="e.g. Google India, TCS"
              value={formData.companyName} onChange={e => set('companyName', e.target.value)} required />
          </div>
          <div>
            <label className="input-label">Job Role Title *</label>
            <input type="text" className="input-field" placeholder="e.g. Software Engineer (SDE-1)"
              value={formData.jobTitle} onChange={e => set('jobTitle', e.target.value)} required />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div>
            <label className="input-label">Package (LPA) *</label>
            <input type="number" step="0.1" min="0.1" className="input-field font-semibold"
              value={formData.packageLpa !== undefined && formData.packageLpa !== null ? formData.packageLpa : ''}
              onChange={e => set('packageLpa', e.target.value === '' ? '' : parseFloat(e.target.value))} required />
          </div>
          <div>
            <label className="input-label">Min CGPA *</label>
            <input type="number" step="0.1" min="0" max="10" className="input-field"
              value={formData.minCgpa !== undefined && formData.minCgpa !== null ? formData.minCgpa : ''}
              onChange={e => set('minCgpa', e.target.value === '' ? '' : parseFloat(e.target.value))} required />
          </div>
          <div>
            <label className="input-label">Max Backlogs</label>
            <input type="number" min="0" className="input-field"
              value={formData.maxBacklogs !== undefined && formData.maxBacklogs !== null ? formData.maxBacklogs : ''}
              onChange={e => set('maxBacklogs', e.target.value === '' ? '' : parseInt(e.target.value, 10))} />
          </div>
          <div>
            <label className="input-label">Placement Slot *</label>
            <select className="input-field" value={formData.slot || 3}
              onChange={e => set('slot', parseInt(e.target.value, 10))}>
              {SLOT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div>
            <label className="input-label">Application Deadline *</label>
            <input type="date" className="input-field" value={formData.deadline}
              onChange={e => set('deadline', e.target.value)} required />
          </div>
          <div>
            <label className="input-label">Job Location</label>
            <input type="text" className="input-field" value={formData.location}
              onChange={e => set('location', e.target.value)} />
          </div>
          <div>
            <label className="input-label">Min 10th %</label>
            <input type="number" step="0.1" min="0" max="100" className="input-field"
              value={formData.minTenthPercentage || ''}
              onChange={e => set('minTenthPercentage', e.target.value === '' ? 0 : parseFloat(e.target.value))} />
          </div>
          <div>
            <label className="input-label">Min 12th / Diploma %</label>
            <input type="number" step="0.1" min="0" max="100" className="input-field"
              value={formData.minTwelfthPercentage || ''}
              onChange={e => set('minTwelfthPercentage', e.target.value === '' ? 0 : parseFloat(e.target.value))} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="input-label">Target Batch / Passout Year *</label>
            <select className="input-field" value={formData.passoutYear || 2028}
              onChange={e => set('passoutYear', parseInt(e.target.value, 10))}>
              <option value={2028}>Batch 2028 (Current Graduating Class)</option>
              <option value={2029}>Batch 2029</option>
              <option value={2030}>Batch 2030</option>
            </select>
          </div>
          <div>
            <label className="input-label">Company Logo URL</label>
            <input type="text" className="input-field" placeholder="https://..."
              value={formData.companyLogo} onChange={e => set('companyLogo', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="input-label">Eligible Departments</label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {BRANCHES.map((b, i) => (
              <label key={i} className="flex items-center gap-2.5 p-2.5 rounded-md border border-surface-200 cursor-pointer hover:bg-surface-50 transition-colors">
                <input
                  type="checkbox"
                  className="rounded text-primary-800 focus:ring-primary-600 border-surface-300"
                  checked={formData.eligibleBranches.includes(b)}
                  onChange={() => toggleBranch(b)}
                />
                <span className="text-xs text-ink-600">{b}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="input-label">Job Description</label>
          <textarea rows={3} className="input-field resize-none"
            placeholder="Provide details, expectations, and selection process…"
            value={formData.description} onChange={e => set('description', e.target.value)} />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-surface-100">
          <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button type="submit" className="btn btn-primary">
            <CheckCircle2 className="w-4 h-4" />
            {editingId ? 'Save Changes' : 'Publish Drive'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicantsModal({ drive, applicants, isOpen, onClose, onStatusChange }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose}
      title={drive ? `Applicants — ${drive.companyName}` : ''}
      maxWidth="max-w-4xl">
      {drive && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-surface-50 rounded-lg border border-surface-200 text-xs">
            <span className="font-medium text-ink">{applicants.length} total applicants</span>
            <span className="text-ink-400">Min CGPA: <span className="font-semibold text-ink">{drive.minCgpa}</span></span>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {applicants.length === 0 ? (
              <div className="text-center py-8 text-ink-400">
                <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No applications received yet.</p>
              </div>
            ) : applicants.map(app => (
              <div key={app.id} className="p-3 rounded-lg border border-surface-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{app.studentName}</p>
                    <span className="text-xs font-mono text-primary-700">({app.usn})</span>
                  </div>
                  <p className="text-xs text-ink-400 mt-0.5">
                    {app.department} &nbsp;·&nbsp; CGPA: <span className="font-semibold text-ink">{app.cgpa}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={app.status} />
                  <button onClick={() => onStatusChange(app.id, 'Shortlisted')} className="btn btn-secondary btn-xs text-primary-700">
                    Shortlist
                  </button>
                  <button onClick={() => onStatusChange(app.id, 'Selected')} className="btn btn-secondary btn-xs text-success-600">
                    Select
                  </button>
                  <button onClick={() => onStatusChange(app.id, 'Rejected')} className="btn btn-secondary btn-xs text-danger-600">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

const SLOT_COLORS = {
  1: { bg: '#FEF3C7', text: '#92400E' },
  2: { bg: '#DBEAFE', text: '#1E40AF' },
  3: { bg: '#D1FAE5', text: '#065F46' },
  4: { bg: '#F3E8FF', text: '#5B21B6' },
};

const EMPTY_FORM = {
  companyName: '', companyLogo: '', jobTitle: '', jobRole: 'Full Time',
  packageLpa: 7.5, location: 'Bengaluru',
  deadline: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  driveDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  minCgpa: 6.5, maxBacklogs: 0, passoutYear: 2028,
  slot: 2, slotLabel: 'Dream',
  minTenthPercentage: 0, minTwelfthPercentage: 0,
  eligibleBranches: ['Information Science & Engineering', 'Computer Science & Engineering'],
  description: ''
};

export default function ManageDrives() {
  const { showToast } = useNotifications();

  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [viewingResume, setViewingResume] = useState(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getDrives();
      if (res.success) setDrives(res.drives || []);
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setShowForm(true);
  };

  const openEdit = (drive) => {
    setEditingId(drive.id);
    setFormData({
      companyName: drive.companyName || '',
      companyLogo: drive.companyLogo || '',
      jobTitle: drive.jobTitle || '',
      jobRole: drive.jobRole || 'Full Time',
      packageLpa: drive.packageLpa !== undefined ? drive.packageLpa : 7.5,
      location: drive.location || 'Bengaluru',
      deadline: drive.deadline || '',
      driveDate: drive.driveDate || '',
      minCgpa: drive.minCgpa !== undefined ? drive.minCgpa : 6.5,
      maxBacklogs: drive.maxBacklogs !== undefined ? drive.maxBacklogs : 0,
      passoutYear: drive.passoutYear || drive.graduationYear || 2028,
      slot: drive.slot || 2,
      slotLabel: drive.slotLabel || 'Dream',
      minTenthPercentage: drive.minTenthPercentage || 0,
      minTwelfthPercentage: drive.minTwelfthPercentage || 0,
      eligibleBranches: drive.eligibleBranches || ['Information Science & Engineering', 'Computer Science & Engineering'],
      description: drive.description || drive.jobDescription || ''
    });
    setShowForm(true);
  };

  const handleSubmit = async (data) => {
    try {
      const res = editingId
        ? await api.updateDrive(editingId, data)
        : await api.createDrive(data);
      if (res.success) {
        showToast('Success', res.message, 'success');
        setShowForm(false);
        load();
      }
    } catch (err) {
      showToast('Error', err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this placement drive?')) return;
    try {
      const res = await api.deleteDrive(id);
      if (res.success) { showToast('Deleted', res.message, 'success'); load(); }
    } catch (err) {
      showToast('Error', err.message, 'error');
    }
  };

  const openApplicants = (drive) => {
    setSelectedDrive(drive);
  };

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary-700" />
            Placement Drive Management
          </h2>
          <p className="text-xs text-ink-400 mt-0.5">Create drives, set eligibility, and manage applicants</p>
        </div>
        <button onClick={openCreate} className="btn btn-primary">
          <Plus className="w-4 h-4" /> Create Drive
        </button>
      </div>

      {/* Drive list */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-lg" />)}
        </div>
      ) : drives.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="w-10 h-10 text-ink-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-ink">No drives posted yet</p>
          <button onClick={openCreate} className="btn btn-primary btn-sm mt-3 mx-auto">
            <Plus className="w-3.5 h-3.5" /> Create your first drive
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {drives.map(drive => (
            <div key={drive.id} className="card p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:shadow-card-md transition-shadow">

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg border border-surface-200 bg-surface-50 flex items-center justify-center flex-shrink-0 p-1.5">
                  <img src={drive.companyLogo} alt={drive.companyName}
                    className="max-h-full max-w-full object-contain"
                    onError={e => { e.target.onerror = null; e.target.src = 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100'; }} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>{drive.companyName}</h3>
                    <span className="badge badge-amber">₹{drive.packageLpa} LPA</span>
                  </div>
                  <p style={{ fontSize: '0.75rem', color: '#1E3A5F', fontWeight: 600, marginTop: '0.125rem' }}>{drive.jobTitle}</p>
                  <p style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.125rem', fontFamily: 'monospace' }}>
                    {drive.location} · Min CGPA {drive.minCgpa} · Deadline: {drive.deadline}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                {/* Slot badge */}
                {drive.slot && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                    fontSize: '0.65rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px',
                    backgroundColor: (SLOT_COLORS[drive.slot] || SLOT_COLORS[3]).bg,
                    color: (SLOT_COLORS[drive.slot] || SLOT_COLORS[3]).text
                  }}>
                    <Award style={{ width: '0.7rem', height: '0.7rem' }} />
                    {drive.slotLabel || `Slot ${drive.slot}`}
                  </span>
                )}
                <button onClick={() => openEdit(drive)} className="btn btn-secondary btn-sm text-primary-700 hover:bg-primary-50" title="Edit Drive">
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => openApplicants(drive)} className="btn btn-secondary btn-sm">
                  <Users className="w-3.5 h-3.5" /> Applicants
                </button>
                <button onClick={() => handleDelete(drive.id)} className="btn btn-secondary btn-sm text-danger-600 hover:bg-danger-50" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <DriveFormModal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        editingId={editingId}
        initialData={formData}
        onSubmit={handleSubmit}
      />

      <DriveTrackingModal
        isOpen={!!selectedDrive}
        onClose={() => setSelectedDrive(null)}
        drive={selectedDrive}
        onDriveUpdated={load}
      />

      <ResumeViewer
        isOpen={!!viewingResume}
        onClose={() => setViewingResume(null)}
        student={viewingResume}
      />
    </div>
  );
}
