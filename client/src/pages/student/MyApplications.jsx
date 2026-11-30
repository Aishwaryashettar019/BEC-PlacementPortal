import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { FileText, Building2, Calendar, CheckCircle2, XCircle, Clock, MessageSquare } from 'lucide-react';

function TimelineStep({ label, isDone, isCurrent, isError }) {
  return (
    <div
      className="flex-1 p-3 rounded-lg border text-center transition-colors"
      style={{
        backgroundColor: isError ? '#FEF2F2' : isDone ? '#F0FDF4' : isCurrent ? '#EFF6FF' : '#F8FAFC',
        borderColor: isError ? '#FECACA' : isDone ? '#BBF7D0' : isCurrent ? '#BFDBFE' : '#E2E8F0',
        color: isError ? '#B91C1C' : isDone ? '#15803D' : isCurrent ? '#1E3A5F' : '#64748B'
      }}
    >
      <div className="flex justify-center mb-1">
        {isError   ? <XCircle style={{ width: '1rem', height: '1rem', color: '#DC2626' }} /> :
         isDone    ? <CheckCircle2 style={{ width: '1rem', height: '1rem', color: '#16A34A' }} /> :
         isCurrent ? <Clock style={{ width: '1rem', height: '1rem', color: '#2563EB' }} /> :
                     <Clock style={{ width: '1rem', height: '1rem', color: '#94A3B8' }} />}
      </div>
      <p style={{ fontSize: '0.75rem', fontWeight: 700 }}>{label}</p>
    </div>
  );
}

function getTimeline(status) {
  const norm = String(status || '').toUpperCase();
  const isSelected = ['SELECTED', 'OFFER_RECEIVED', 'PLACED'].includes(norm);
  const isShortlisted = norm === 'SHORTLISTED' || ['ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW'].includes(norm);
  const isRejected = norm === 'REJECTED';
  const isApplied = norm === 'APPLIED';

  return [
    { label: 'Applied',     isDone: isShortlisted || isSelected, isCurrent: isApplied,     isError: false },
    { label: 'Shortlisted', isDone: isSelected,                  isCurrent: isShortlisted, isError: false },
    { label: 'Result',      isDone: isSelected,                  isCurrent: false,         isError: isRejected },
  ];
}

export default function MyApplications() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, [user]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getApplications();
      if (res.success) setApplications(res.applications || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fadeIn">

      {/* Header */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
            My Applications
          </h2>
          <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.125rem' }}>
            Real-time tracking for all drives applied by <span style={{ fontWeight: 700, color: '#0F172A' }}>{user?.name}</span>
          </p>
        </div>
        <span className="badge badge-gray" style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.25rem 0.75rem' }}>
          {applications.length} total
        </span>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton" style={{ height: '10rem', borderRadius: '8px' }} />)}
        </div>
      ) : applications.length === 0 ? (
        <div className="card p-12 text-center" style={{ padding: '3rem 1rem' }}>
          <Clock style={{ width: '2.5rem', height: '2.5rem', color: '#64748B', margin: '0 auto 0.75rem' }} />
          <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>No applications submitted yet</p>
          <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>Browse eligible placement drives and click "Apply Now".</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map(app => {
            const timeline = getTimeline(app.status);
            return (
              <div key={app.id || app._id} className="card p-5" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                {/* Drive header */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: '2.5rem', height: '2.5rem', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Building2 style={{ width: '1.25rem', height: '1.25rem', color: '#64748B' }} />
                    </div>
                    <div>
                      <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>{app.companyName}</p>
                      <p style={{ fontSize: '0.75rem', color: '#1E3A5F', fontWeight: 600 }}>{app.jobTitle}</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.72rem', color: '#64748B' }}>
                      <Calendar style={{ width: '0.875rem', height: '0.875rem' }} />
                      Applied: {app.appliedDate || app.applicationDate || 'Recent'}
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                </div>

                {/* Timeline */}
                <div>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Recruitment Pipeline</p>
                  <div className="flex gap-2">
                    {timeline.map((step, i) => <TimelineStep key={i} {...step} />)}
                  </div>
                </div>

                {/* Remarks */}
                {app.remarks && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.75rem', backgroundColor: '#FFFBEB', borderRadius: '8px', border: '1px solid #FEF3C7', fontSize: '0.75rem', color: '#B45309' }}>
                    <MessageSquare style={{ width: '1rem', height: '1rem', color: '#D97706', flexShrink: 0, marginTop: '0.125rem' }} />
                    <div>
                      <span style={{ fontWeight: 700 }}>TPO Remarks: </span>
                      {app.remarks}
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
