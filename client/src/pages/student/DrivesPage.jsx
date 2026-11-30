import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import DriveCard from '../../components/DriveCard';
import Modal from '../../components/Modal';
import { Briefcase, Search, SlidersHorizontal, CheckCircle2, AlertCircle, Info, ShieldCheck } from 'lucide-react';

export default function DrivesPage() {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [drives, setDrives] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterEligibility, setFilterEligibility] = useState('all');
  const [filterSlot, setFilterSlot] = useState('all');
  const [minPackage, setMinPackage] = useState(0);
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [showPolicy, setShowPolicy] = useState(false);

  useEffect(() => { load(); }, [user]);

  const load = async () => {
    setLoading(true);
    try {
      const targetStudentId = user?.id || user?.usn;
      const [drivesRes, appsRes] = await Promise.all([
        api.getDrives(targetStudentId),
        api.getApplications()
      ]);
      if (drivesRes.success) setDrives(drivesRes.drives || []);
      if (appsRes.success) setApplications(appsRes.applications || []);
    } catch (err) {
      showToast('Error', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (driveId) => {
    try {
      const res = await api.applyForDrive(driveId);
      if (res.success) {
        showToast('Application Submitted', res.message || 'Application submitted to TPO.', 'success');
        await load();
      } else {
        showToast('Application Failed', res.message || 'Unable to submit application.', 'error');
      }
    } catch (err) {
      showToast('Application Error', err.message || 'Failed to submit application.', 'error');
    }
  };

  const filtered = drives.filter(d => {
    const q = searchQuery.toLowerCase();
    const matchSearch = d.companyName.toLowerCase().includes(q) ||
      d.jobTitle.toLowerCase().includes(q) || d.location.toLowerCase().includes(q);
    const matchElig = filterEligibility === 'all' || d.eligibility?.isEligible;
    const matchSlot = filterSlot === 'all' || String(d.slot) === filterSlot;
    const matchPkg = d.packageLpa >= minPackage;
    return matchSearch && matchElig && matchSlot && matchPkg;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fadeIn">

      {/* BEC Placement Policy Summary Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)',
        borderRadius: '12px', padding: '1rem 1.25rem', color: '#fff',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem'
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <ShieldCheck style={{ width: '1.125rem', height: '1.125rem', color: '#FCD34D' }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.02em' }}>
              BEC Placement Policy — Slot System
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
            {[
              { slot: 1, label: 'Super Dream', ctc: 'CTC ≥ ₹8 LPA', color: '#FEF3C7', textColor: '#92400E' },
              { slot: 2, label: 'Dream', ctc: '₹5.5–7.99 LPA', color: '#DBEAFE', textColor: '#1E40AF' },
              { slot: 3, label: 'Standard', ctc: '₹3–5.49 LPA', color: '#D1FAE5', textColor: '#065F46' },
              { slot: 4, label: 'Core / Product', ctc: 'Any CTC', color: '#F3E8FF', textColor: '#5B21B6' },
            ].map(s => (
              <div key={s.slot} style={{
                backgroundColor: s.color, borderRadius: '6px', padding: '0.375rem 0.5rem',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '0.65rem', fontWeight: 800, color: s.textColor }}>
                  Slot {s.slot}
                </div>
                <div style={{ fontSize: '0.6rem', fontWeight: 600, color: s.textColor, opacity: 0.85 }}>
                  {s.label}
                </div>
                <div style={{ fontSize: '0.55rem', color: s.textColor, opacity: 0.7 }}>
                  {s.ctc}
                </div>
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={() => setShowPolicy(!showPolicy)}
          style={{
            padding: '0.375rem 0.75rem', fontSize: '0.65rem', fontWeight: 700,
            borderRadius: '6px', border: '1px solid rgba(255,255,255,0.3)',
            backgroundColor: 'transparent', color: '#FCD34D', cursor: 'pointer',
            whiteSpace: 'nowrap', flexShrink: 0
          }}
        >
          {showPolicy ? 'Hide Details' : 'View Policy'}
        </button>
      </div>

      {/* Expandable policy details */}
      {showPolicy && (
        <div className="card p-4" style={{ fontSize: '0.75rem', color: '#334155', lineHeight: 1.7 }}>
          <h3 style={{ fontWeight: 700, marginBottom: '0.5rem', color: '#0F172A' }}>BEC Placement Eligibility Rules</h3>
          <ul style={{ paddingLeft: '1.25rem', margin: 0 }}>
            <li><strong>Backlogs:</strong> Students with 4 or more active backlogs are <strong>NOT permitted</strong> to register for placement.</li>
            <li><strong>Slot 1 Placement:</strong> If selected in Slot 1 (Super Dream ≥₹8L), you are <strong>de-registered</strong> from all remaining drives.</li>
            <li><strong>Slot 2/3 Placement:</strong> If selected in Slot 2 or 3, you remain eligible for <strong>higher priority slots only</strong>.</li>
            <li><strong>Slot 4 (Core/Product):</strong> Core companies with any CTC can participate anytime. Student must choose either highest offer or core/product offer.</li>
            <li><strong>Registration:</strong> Campus placement registration is for ONE ACADEMIC YEAR ONLY. Not compulsory.</li>
            <li><strong>Academic Requirements:</strong> Each drive may have minimum CGPA, 10th %, 12th % and branch requirements.</li>
          </ul>
        </div>
      )}

      {/* Header + filters */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Briefcase style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
              Placement Drives (2028 Batch)
            </h2>
            <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.125rem' }}>
              Showing drives for <span style={{ fontWeight: 600, color: '#0F172A' }}>{user?.department}</span>
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: '#475569' }}>
            <CheckCircle2 style={{ width: '1rem', height: '1rem', color: '#16A34A' }} />
            {filtered.length} drive{filtered.length !== 1 ? 's' : ''} available
          </div>
        </div>

        {/* Filter row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search style={{ width: '1rem', height: '1rem', color: '#64748B', position: 'absolute', left: '0.75rem', top: '0.625rem', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search company, role, location…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select value={filterSlot} onChange={e => setFilterSlot(e.target.value)} className="input-field">
            <option value="all">All Slots</option>
            <option value="1">Slot 1 — Super Dream (≥₹8L)</option>
            <option value="2">Slot 2 — Dream (₹5.5–7.99L)</option>
            <option value="3">Slot 3 — Standard (₹3–5.49L)</option>
            <option value="4">Slot 4 — Core / Product</option>
          </select>
          <select value={filterEligibility} onChange={e => setFilterEligibility(e.target.value)} className="input-field">
            <option value="all">All Drives</option>
            <option value="eligible">Eligible Drives Only</option>
          </select>
          <select value={minPackage} onChange={e => setMinPackage(Number(e.target.value))} className="input-field">
            <option value={0}>All Packages</option>
            <option value={5}>≥ 5.0 LPA</option>
            <option value={7.5}>≥ 7.5 LPA</option>
            <option value={10}>≥ 10.0 LPA</option>
          </select>
        </div>
      </div>

      {/* Drive grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="skeleton" style={{ height: '14rem', borderRadius: '8px' }} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center" style={{ padding: '3rem 1rem' }}>
          <AlertCircle style={{ width: '2.5rem', height: '2.5rem', color: '#64748B', margin: '0 auto 0.75rem' }} />
          <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>No matching drives found</p>
          <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(drive => (
            <DriveCard
              key={drive.id || drive._id}
              drive={drive}
              user={user}
              application={applications.find(a =>
                (a.driveId && (a.driveId === drive.id || a.driveId === drive._id)) ||
                (a.placementDriveId && (String(a.placementDriveId) === String(drive.id) || String(a.placementDriveId) === String(drive._id))) ||
                (a.companyName && drive.companyName && a.companyName.toLowerCase() === drive.companyName.toLowerCase())
              )}
              onApply={handleApply}
              onViewDetails={setSelectedDrive}
            />
          ))}
        </div>
      )}

      {/* Detail modal */}
      <Modal
        isOpen={!!selectedDrive}
        onClose={() => setSelectedDrive(null)}
        title={selectedDrive ? `${selectedDrive.companyName} — Drive Details` : ''}
      >
        {selectedDrive && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', padding: '1rem', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <img src={selectedDrive.companyLogo} alt={selectedDrive.companyName}
                style={{ width: '3.5rem', height: '3.5rem', objectFit: 'contain', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', padding: '0.25rem' }} />
              <div>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>{selectedDrive.jobTitle}</h4>
                <p style={{ fontSize: '0.75rem', color: '#1E3A5F', fontWeight: 600, marginTop: '0.125rem' }}>₹{selectedDrive.packageLpa} LPA · {selectedDrive.location} · {selectedDrive.slotLabel || `Slot ${selectedDrive.slot}`}</p>
                <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.125rem' }}>Drive Date: {selectedDrive.driveDate}</p>
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.375rem' }}>Job Description</p>
              <p style={{ fontSize: '0.875rem', color: '#334155', backgroundColor: '#F8FAFC', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0', lineHeight: 1.6 }}>
                {selectedDrive.description}
              </p>
            </div>

            {/* Eligibility & Application Status in Modal */}
            {(() => {
              const app = applications.find(a =>
                (a.driveId && (a.driveId === selectedDrive.id || a.driveId === selectedDrive._id)) ||
                (a.placementDriveId && (String(a.placementDriveId) === String(selectedDrive.id) || String(a.placementDriveId) === String(selectedDrive._id))) ||
                (a.companyName && selectedDrive.companyName && a.companyName.toLowerCase() === selectedDrive.companyName.toLowerCase())
              );
              const elig = selectedDrive.eligibility || { isEligible: true, reasons: [] };

              return (
                <div style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0' }}>
                  {app ? (
                    <div style={{ padding: '0.75rem 1rem', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#166534' }}>Application Status:</span>
                      <span style={{ padding: '0.25rem 0.625rem', backgroundColor: '#DCFCE7', color: '#15803D', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                        {app.status || 'Applied'}
                      </span>
                    </div>
                  ) : !elig.isEligible ? (
                    <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '0.875rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <AlertCircle style={{ width: '1.125rem', height: '1.125rem', color: '#DC2626', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#991B1B' }}>Not Eligible for this Drive</span>
                      </div>
                      <p style={{ fontSize: '0.75rem', color: '#7F1D1D', marginBottom: '0.375rem', fontWeight: 500 }}>
                        You cannot apply because you do not satisfy the following criteria:
                      </p>
                      <ul style={{ paddingLeft: '1.25rem', margin: 0, listStyle: 'disc', lineHeight: 1.6 }}>
                        {elig.reasons.map((r, i) => (
                          <li key={i} style={{ fontSize: '0.72rem', color: '#991B1B' }}>{r}</li>
                        ))}
                      </ul>
                      <div style={{ marginTop: '0.75rem', padding: '0.5rem', backgroundColor: '#FEE2E2', borderRadius: '6px', fontSize: '0.7rem', color: '#B91C1C', fontWeight: 600, textAlign: 'center' }}>
                        Application is locked per BEC Placement Policy & Drive Requirements
                      </div>
                    </div>
                  ) : (() => {
                      const deadlineVal = selectedDrive.applicationDeadline || selectedDrive.deadline;
                      let isDeadlinePassed = false;
                      if (deadlineVal) {
                        let dDate = new Date(deadlineVal);
                        if (/^\d{4}-\d{2}-\d{2}$/.test(String(deadlineVal).trim())) {
                          const [y, m, d] = String(deadlineVal).trim().split('-').map(Number);
                          dDate = new Date(y, m - 1, d, 23, 59, 59, 999);
                        }
                        if (new Date() > dDate) isDeadlinePassed = true;
                      }

                      if (isDeadlinePassed) {
                        return (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#DC2626' }}>Application Closed (Deadline Passed)</span>
                            <button
                              disabled
                              style={{
                                backgroundColor: '#E2E8F0', color: '#64748B', padding: '0.5rem 1.25rem',
                                borderRadius: '6px', border: 'none', fontWeight: 700, fontSize: '0.8rem',
                                cursor: 'not-allowed'
                              }}
                            >
                              Application Closed
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <CheckCircle2 style={{ width: '1.125rem', height: '1.125rem', color: '#16A34A' }} />
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#15803D' }}>Eligible to Apply</span>
                          </div>
                          <button
                            onClick={() => {
                              handleApply(selectedDrive.id || selectedDrive._id);
                              setSelectedDrive(null);
                            }}
                            style={{
                              backgroundColor: '#1E3A5F', color: '#FFFFFF', padding: '0.5rem 1.25rem',
                              borderRadius: '6px', border: 'none', fontWeight: 700, fontSize: '0.8rem',
                              cursor: 'pointer'
                            }}
                          >
                            Apply for this Drive
                          </button>
                        </div>
                      );
                    })()}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>
    </div>
  );
}
