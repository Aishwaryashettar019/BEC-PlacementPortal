import React, { useState } from 'react';
import { MapPin, Calendar, CheckCircle2, XCircle, ArrowRight, Clock, Info, ShieldAlert, Award } from 'lucide-react';
import StatusBadge from './StatusBadge';

const SLOT_COLORS = {
  1: { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E', label: 'Slot 1 · Super Dream' },
  2: { bg: '#DBEAFE', border: '#3B82F6', text: '#1E40AF', label: 'Slot 2 · Dream' },
  3: { bg: '#D1FAE5', border: '#10B981', text: '#065F46', label: 'Slot 3 · Standard' },
  4: { bg: '#F3E8FF', border: '#8B5CF6', text: '#5B21B6', label: 'Slot 4 · Core / Product' },
};

export default function DriveCard({ drive, user, application, onApply, onViewDetails }) {
  const [loading, setLoading] = useState(false);
  const eligibility = drive.eligibility || { isEligible: true, reasons: [] };
  const isApplied = !!application;
  const isEligible = eligibility.isEligible;
  const slotStyle = SLOT_COLORS[drive.slot] || SLOT_COLORS[3];
  const isStudentRole = user?.role?.toUpperCase() === 'STUDENT' || user?.role === 'student';

  const deadlineVal = drive.applicationDeadline || drive.deadline;
  let isDeadlinePassed = false;
  if (deadlineVal) {
    let dDate = new Date(deadlineVal);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(deadlineVal).trim())) {
      const [y, m, d] = String(deadlineVal).trim().split('-').map(Number);
      dDate = new Date(y, m - 1, d, 23, 59, 59, 999);
    }
    if (new Date() > dDate) {
      isDeadlinePassed = true;
    }
  }

  const handleApplyClick = async (e) => {
    e.stopPropagation();
    if (!isEligible || isApplied || isDeadlinePassed || loading) return;
    setLoading(true);
    try {
      await onApply(drive.id || drive._id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-4 flex flex-col justify-between hover:shadow-md transition-shadow duration-150" style={{ position: 'relative', overflow: 'hidden' }}>

      {/* Slot Badge */}
      <div style={{
        position: 'absolute', top: 0, right: 0,
        padding: '0.2rem 0.75rem 0.2rem 0.875rem',
        fontSize: '0.6rem', fontWeight: 800, letterSpacing: '0.02em',
        backgroundColor: slotStyle.bg, color: slotStyle.text,
        borderBottomLeftRadius: '8px', borderLeft: `2px solid ${slotStyle.border}`,
        borderBottom: `2px solid ${slotStyle.border}`,
        display: 'flex', alignItems: 'center', gap: '0.3rem'
      }}>
        <Award style={{ width: '0.7rem', height: '0.7rem' }} />
        {slotStyle.label}
      </div>

      {/* Company header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem', paddingTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '2.75rem', height: '2.75rem', borderRadius: '8px', border: '1px solid #E2E8F0',
              backgroundColor: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, padding: '0.375rem'
            }}>
              <img
                src={drive.companyLogo}
                alt={drive.companyName}
                style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                onError={(e) => { e.target.onerror = null; e.target.src = 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100'; }}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {drive.companyName}
              </h3>
              <p style={{ fontSize: '0.72rem', color: '#2563EB', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {drive.jobTitle}
              </p>
            </div>
          </div>

          <span style={{
            display: 'inline-flex', alignItems: 'center', fontSize: '0.65rem', fontWeight: 700,
            padding: '0.2rem 0.65rem', borderRadius: '9999px', whiteSpace: 'nowrap', flexShrink: 0,
            backgroundColor: '#FEF3C7', color: '#B45309'
          }}>
            ₹{drive.packageLpa} LPA
          </span>
        </div>

        {/* Meta grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.375rem 1rem', padding: '0.625rem 0', borderTop: '1px solid #F1F5F9', borderBottom: '1px solid #F1F5F9' }}>
          {[
            { icon: MapPin,    text: drive.location },
            { icon: Info,      text: `CGPA ≥ ${drive.minCgpa}` },
            { icon: Calendar,  text: `Due: ${drive.deadline}` },
            { icon: Clock,     text: `Backlogs ≤ ${drive.maxBacklogs}` },
          ].map(({ icon: Ic, text }) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.7rem', color: '#475569', overflow: 'hidden' }}>
              <Ic style={{ width: '0.875rem', height: '0.875rem', flexShrink: 0, color: '#94A3B8' }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
            </div>
          ))}
        </div>

        {/* Description */}
        {drive.description && (
          <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.5rem', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {drive.description}
          </p>
        )}

        {/* Branch pills */}
        {drive.eligibleBranches?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: '0.5rem' }}>
            {drive.eligibleBranches.slice(0, 4).map((branch, i) => (
              <span key={i} style={{
                fontSize: '0.6rem', backgroundColor: '#F1F5F9', color: '#475569',
                border: '1px solid #E2E8F0', padding: '0.125rem 0.5rem', borderRadius: '4px'
              }}>
                {branch.split(' ')[0]}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ paddingTop: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid #F1F5F9' }}>
        {isStudentRole ? (
          isApplied ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Status:</span>
              <StatusBadge status={application.status} />
            </div>
          ) : !isEligible ? (
            /* ── NOT ELIGIBLE BANNER ── */
            <div style={{
              backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px',
              padding: '0.625rem 0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', marginBottom: '0.375rem' }}>
                <ShieldAlert style={{ width: '1rem', height: '1rem', color: '#DC2626', flexShrink: 0 }} />
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#991B1B' }}>Not Eligible</span>
              </div>
              <ul style={{ paddingLeft: '1.25rem', margin: 0, listStyle: 'disc', lineHeight: 1.6 }}>
                {eligibility.reasons.map((r, i) => (
                  <li key={i} style={{ fontSize: '0.68rem', color: '#7F1D1D' }}>{r}</li>
                ))}
              </ul>
            </div>
          ) : isDeadlinePassed ? (
            /* ── DEADLINE PASSED ── */
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600 }}>
                <Clock style={{ width: '0.85rem', height: '0.85rem' }} /> Deadline Passed
              </span>
              <button
                disabled
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
                  padding: '0.375rem 0.875rem', fontSize: '0.75rem', fontWeight: 600,
                  borderRadius: '6px', border: '1px solid #CBD5E1', cursor: 'not-allowed',
                  backgroundColor: '#F1F5F9', color: '#64748B'
                }}
              >
                Application Closed
              </button>
            </div>
          ) : (
            /* ── ELIGIBLE — can apply ── */
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: '#16A34A', fontWeight: 500 }}>
                <CheckCircle2 style={{ width: '0.875rem', height: '0.875rem' }} /> Eligible
              </span>

              <button
                onClick={handleApplyClick}
                disabled={loading}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
                  padding: '0.375rem 0.875rem', fontSize: '0.75rem', fontWeight: 600,
                  borderRadius: '6px', border: 'none', cursor: 'pointer',
                  backgroundColor: '#1E3A5F', color: '#FFFFFF',
                  transition: 'background-color 0.15s', opacity: loading ? 0.6 : 1
                }}
              >
                {loading ? 'Submitting…' : 'Apply Now'}
                {!loading && <ArrowRight style={{ width: '0.875rem', height: '0.875rem' }} />}
              </button>
            </div>
          )
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <StatusBadge status={drive.status || 'Active'} />
            <button
              onClick={() => onViewDetails && onViewDetails(drive)}
              style={{
                padding: '0.375rem 0.75rem', fontSize: '0.72rem', fontWeight: 500,
                borderRadius: '6px', border: '1px solid #E2E8F0', backgroundColor: '#fff',
                color: '#0F172A', cursor: 'pointer'
              }}
            >
              Manage
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
