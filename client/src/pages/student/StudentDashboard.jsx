import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import StatCard from '../../components/StatCard';
import DriveCard from '../../components/DriveCard';
import StatusBadge from '../../components/StatusBadge';
import {
  Briefcase,
  FileCheck,
  Award,
  TrendingUp,
  ArrowRight,
  Calendar,
  AlertCircle,
  GraduationCap,
  Sparkles,
  MapPin,
  ChevronRight
} from 'lucide-react';

export default function StudentDashboard({ setActiveTab, onViewSDPDetails }) {
  const { user } = useAuth();
  const { showToast } = useNotifications();
  const [drives, setDrives] = useState([]);
  const [applications, setApplications] = useState([]);
  const [studentDetails, setStudentDetails] = useState(null);
  const [sdps, setSdps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [user]);

  const loadData = async () => {
    setLoading(true);
    try {
      const targetStudentId = user?.id || user?.usn;
      const [drivesRes, appsRes, studentRes, sdpRes] = await Promise.all([
        api.getDrives(targetStudentId),
        api.getApplications(),
        api.getStudentMe().catch(() => null),
        api.getSDPs({ publishedOnly: true }).catch(() => ({ success: false, sdps: [] }))
      ]);
      if (drivesRes?.success) setDrives(drivesRes.drives || []);
      if (appsRes?.success) setApplications(appsRes.applications || []);
      if (studentRes?.success && studentRes.student) setStudentDetails(studentRes.student);
      if (sdpRes?.success) setSdps(sdpRes.sdps || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleApply = async (driveId) => {
    try {
      const res = await api.applyForDrive(driveId);
      if (res.success) {
        showToast('Application Submitted', res.message || 'Successfully applied for drive!', 'success');
        await loadData();
      } else {
        showToast('Application Failed', res.message || 'Unable to submit application.', 'error');
      }
    } catch (err) {
      showToast('Application Error', err.message || 'Failed to apply for drive.', 'error');
    }
  };

  const activeStudent = studentDetails || user;
  const currentStatus = activeStudent?.placementStatus || 'Not Placed';
  const isPlaced = currentStatus === 'Placed';
  const isSelected = currentStatus === 'Selected / Offer Received' || currentStatus === 'Selected';
  const isNotPlaced = currentStatus === 'Not Placed' || currentStatus === 'Unplaced';
  const isRejected = currentStatus === 'Rejected';
  const isNotEligible = currentStatus === 'Not Eligible';

  const eligibleDrives = drives.filter(d => d.eligibility?.isEligible);

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="skeleton" style={{ height: '6rem', borderRadius: '8px' }} />)}
      </div>
      <div className="skeleton" style={{ height: '12rem', borderRadius: '8px' }} />
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fadeIn">

      {/* Welcome banner */}
      <div className="card p-5" style={{ borderLeft: '4px solid #1E3A5F', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <p style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Placement Session 2028 Batch
            </p>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', marginTop: '0.25rem' }}>
              Welcome back, <span style={{ color: '#1E3A5F' }}>{activeStudent?.fullName || activeStudent?.name}</span>
            </h2>
            <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.25rem' }}>
              {activeStudent?.department} &nbsp;·&nbsp; USN: <span style={{ fontFamily: 'monospace' }}>{activeStudent?.usn}</span>
              &nbsp;·&nbsp; CGPA: <span style={{ fontWeight: 600, color: '#16A34A' }}>{activeStudent?.cgpa}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button onClick={() => setActiveTab('profile')} className="btn btn-secondary btn-sm">Update Profile</button>
            <button onClick={() => setActiveTab('drives')} className="btn btn-primary btn-sm">
              <Briefcase style={{ width: '0.875rem', height: '0.875rem' }} /> Browse Drives
            </button>
          </div>
        </div>
      </div>

      {/* Prominent Placement Status Card */}
      <div className="card p-5 overflow-hidden" style={{
        position: 'relative',
        backgroundColor: isPlaced ? '#F0FDF4' : isSelected ? '#FEFCE8' : isRejected ? '#FEF2F2' : isNotEligible ? '#F8FAFC' : '#FFFFFF',
        border: `1.5px solid ${isPlaced ? '#86EFAC' : isSelected ? '#FDE047' : isRejected ? '#FCA5A5' : isNotEligible ? '#CBD5E1' : '#E2E8F0'}`,
        borderRadius: '12px'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', borderBottom: (isPlaced || isSelected) ? '1px solid rgba(0,0,0,0.06)' : 'none', paddingBottom: (isPlaced || isSelected) ? '1rem' : '0' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748B' }}>
                Official Placement Tracker
              </span>
              <StatusBadge status={currentStatus} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', marginTop: '0.375rem' }}>
              {isPlaced && '🟢 Congratulations! You are Placed'}
              {isSelected && '🟡 Offer Letter Received / Selected'}
              {isNotPlaced && '🔴 Current Status: Not Placed'}
              {isRejected && '🔴 Application Outcome: Rejected'}
              {isNotEligible && '⚪ Placement Status: Not Eligible'}
            </h3>
            <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>
              {isPlaced && 'Your institutional placement record has been verified and confirmed by TPO Cell.'}
              {isSelected && 'You have received an official recruitment offer. Review details below.'}
              {isNotPlaced && 'You are currently active for campus recruitment drives. Apply for eligible drives below.'}
              {isRejected && 'Your application for current drive was not selected. Keep building skills and apply for upcoming drives.'}
              {isNotEligible && 'Your profile is currently marked as not eligible for active recruitment drives. Please contact TPO Desk.'}
            </p>
          </div>

          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center' }}>
            <span style={{ fontSize: '0.65rem', color: '#94A3B8', fontWeight: 600 }}>Status Managed by Admin</span>
            <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 500, marginTop: '0.125rem' }}>Updated in Real-Time</span>
          </div>
        </div>

        {/* Detailed Placed / Selected Info Grid */}
        {(isPlaced || isSelected) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginTop: '1rem', paddingTop: '0.5rem' }}>
            <div style={{ padding: '0.75rem', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Company</span>
              <p style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#0F172A', marginTop: '0.125rem' }}>
                {activeStudent?.placedCompany || 'Company Details Pending'}
              </p>
            </div>

            <div style={{ padding: '0.75rem', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Job Role</span>
              <p style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#1E3A5F', marginTop: '0.125rem' }}>
                {activeStudent?.placedRole || 'Software Development Engineer'}
              </p>
            </div>

            <div style={{ padding: '0.75rem', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Package (CTC)</span>
              <p style={{ fontSize: '0.9375rem', fontWeight: 800, color: '#16A34A', marginTop: '0.125rem' }}>
                {activeStudent?.placedPackage ? `₹ ${activeStudent.placedPackage} LPA` : 'As per Offer Letter'}
              </p>
            </div>

            <div style={{ padding: '0.75rem', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Placement Date</span>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A', marginTop: '0.125rem', fontFamily: 'monospace' }}>
                {activeStudent?.placementDate || new Date().toISOString().split('T')[0]}
              </p>
            </div>

            <div style={{ padding: '0.75rem', backgroundColor: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Offer Status</span>
              <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#B45309', marginTop: '0.125rem' }}>
                {activeStudent?.offerStatus || 'Offer Letter Received'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Eligible Drives"   value={eligibleDrives.length} subtitle="Matching your profile" icon={Briefcase} color="blue" />
        <StatCard title="Applications Sent" value={applications.length} subtitle="Tracked in real time" icon={FileCheck} color="green" />
        <StatCard title="Current CGPA"      value={activeStudent?.cgpa || '—'} subtitle={`Backlogs: ${activeStudent?.backlogs ?? 0}`} icon={TrendingUp} color="amber" />
        <StatCard title="Placement Status"  value={currentStatus} subtitle={activeStudent?.placedCompany ? `At ${activeStudent.placedCompany}` : 'Actively applying'} icon={Award} color="navy" />
      </div>

      {/* Upcoming Skill Development Programs (SDP) Section */}
      <div className="card p-5 space-y-4" style={{ border: '1px solid #E2E8F0', borderRadius: '12px' }}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1E3A5F] flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-none">
                Upcoming Skill Development Programs (SDP)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Workshops, technical bootcamps, and career readiness initiatives for college students
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('sdp')}
            className="text-xs font-bold text-[#1E3A5F] hover:text-[#2563EB] flex items-center gap-1 transition-colors cursor-pointer group"
          >
            <span>View All SDP Trainings ({sdps.length})</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {sdps.length === 0 ? (
          <div className="text-center py-6 text-slate-400">
            <GraduationCap className="w-8 h-8 mx-auto mb-1 opacity-50" />
            <p className="text-xs text-slate-500">No skill development programs scheduled at this time.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sdps.slice(0, 3).map((item) => {
              const st = item.status || 'Upcoming';
              return (
                <div
                  key={item.id || item._id}
                  onClick={() => {
                    const id = item._id || item.id;
                    if (onViewSDPDetails) {
                      onViewSDPDetails(id);
                    } else {
                      window.history.pushState({}, '', `/sdp/${id}`);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="group rounded-xl border border-slate-200 bg-white hover:border-[#1E3A5F] hover:shadow-card-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={item.posterUrl || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=500'}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2 right-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs ${
                        st === 'Ongoing' ? 'bg-emerald-500 text-white' : st === 'Completed' ? 'bg-slate-700 text-white' : 'bg-[#1E3A5F] text-white'
                      }`}>
                        {st}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-[#1E3A5F] transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {item.shortDescription || item.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Calendar className="w-3 h-3 text-[#1E3A5F]" />
                        {new Date(item.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                      <span className="text-blue-600 font-bold flex items-center gap-0.5">
                        Details <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Drives + recent */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Drives */}
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Briefcase style={{ width: '1rem', height: '1rem', color: '#1E3A5F' }} />
              Recommended Drives
            </p>
            <button onClick={() => setActiveTab('drives')} style={{ fontSize: '0.72rem', fontWeight: 600, color: '#1E3A5F', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              View all ({drives.length}) <ArrowRight style={{ width: '0.875rem', height: '0.875rem' }} />
            </button>
          </div>

          {drives.length === 0 ? (
            <div className="card p-10" style={{ textAlign: 'center' }}>
              <Briefcase style={{ width: '2.5rem', height: '2.5rem', color: '#CBD5E1', margin: '0 auto 0.5rem' }} />
              <p style={{ fontSize: '0.875rem', color: '#64748B' }}>No drives available yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {drives.slice(0, 4).map(drive => (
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
                />
              ))}
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="card p-4" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid #E2E8F0' }}>
            <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileCheck style={{ width: '1rem', height: '1rem', color: '#1E3A5F' }} />
              Recent Activity
            </p>
            <button onClick={() => setActiveTab('applications')} style={{ fontSize: '0.72rem', fontWeight: 600, color: '#1E3A5F', background: 'none', border: 'none', cursor: 'pointer' }}>
              View all
            </button>
          </div>

          {applications.length === 0 ? (
            <div style={{ padding: '2rem 0', textAlign: 'center', color: '#64748B' }}>
              <AlertCircle style={{ width: '2rem', height: '2rem', color: '#CBD5E1', margin: '0 auto 0.5rem' }} />
              <p style={{ fontSize: '0.75rem' }}>No applications yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {applications.slice(0, 5).map(app => (
                <div key={app.id} style={{ padding: '0.625rem', borderRadius: '6px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.375rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.companyName}</p>
                      <p style={{ fontSize: '0.65rem', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.jobTitle}</p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.65rem', color: '#94A3B8' }}>
                    <Calendar style={{ width: '0.75rem', height: '0.75rem' }} />
                    {app.appliedDate}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
