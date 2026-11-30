import React from 'react';

const STATUS_STYLES = {
  'Placed':                    { bg: '#DCFCE7', color: '#15803D', dot: '#16A34A' },
  'Selected / Offer Received': { bg: '#FEF3C7', color: '#B45309', dot: '#D97706' },
  'Selected':                  { bg: '#FEF3C7', color: '#B45309', dot: '#D97706' },
  'Not Placed':                { bg: '#FEE2E2', color: '#B91C1C', dot: '#DC2626' },
  'Unplaced':                  { bg: '#FEE2E2', color: '#B91C1C', dot: '#DC2626' },
  'Rejected':                  { bg: '#FEE2E2', color: '#991B1B', dot: '#EF4444' },
  'Not Eligible':              { bg: '#F1F5F9', color: '#475569', dot: '#94A3B8' },
  'Shortlisted':               { bg: '#DBEAFE', color: '#1E3A5F', dot: '#2563EB' },
  'Applied':                   { bg: '#F1F5F9', color: '#475569', dot: '#64748B' },
  'Under Review':              { bg: '#FEF3C7', color: '#B45309', dot: '#D97706' },
  'Interview':                 { bg: '#DBEAFE', color: '#1E3A5F', dot: '#2563EB' },
  'Active':                    { bg: '#DCFCE7', color: '#15803D', dot: '#16A34A' },
  'Upcoming':                  { bg: '#DBEAFE', color: '#1E3A5F', dot: '#2563EB' },
  'Closed':                    { bg: '#F1F5F9', color: '#475569', dot: '#64748B' },
  'Completed':                 { bg: '#FEF3C7', color: '#B45309', dot: '#D97706' },
};

const DEFAULT = { bg: '#F1F5F9', color: '#475569', dot: '#94A3B8' };

export default function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || DEFAULT;
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.25rem',
      fontSize: '0.65rem',
      fontWeight: 600,
      padding: '0.2rem 0.6rem',
      borderRadius: '9999px',
      backgroundColor: s.bg,
      color: s.color,
      whiteSpace: 'nowrap',
      lineHeight: 1.4,
    }}>
      <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '9999px', backgroundColor: s.dot, flexShrink: 0 }} />
      {status}
    </span>
  );
}
