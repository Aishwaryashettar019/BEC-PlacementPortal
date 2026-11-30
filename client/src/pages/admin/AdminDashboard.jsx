import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import DriveTrackingModal from '../../components/DriveTrackingModal';
import {
  BarChart3, Users, Briefcase, Award, TrendingUp, Building2,
  Download, Plus, ChevronRight, UserCheck, UserX, Eye, ArrowUpRight,
  CheckCircle2, RefreshCw, GraduationCap
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

const CHART_COLORS = ['#2563EB', '#16A34A', '#D97706', '#7C3AED', '#DC2626', '#0891B2'];

const TooltipStyle = {
  contentStyle: {
    backgroundColor: '#fff',
    border: '1px solid #E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#0F172A',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07)'
  }
};

export default function AdminDashboard({ setActiveTab }) {
  const [stats, setStats] = useState({
    totalStudents: 0, totalPlaced: 0, totalUnplaced: 0, placementRate: 0,
    highestPackage: 0, averagePackage: 0, totalDrives: 0,
    totalApplications: 0, departmentStats: [], topRecruiters: []
  });
  const [drivesTracking, setDrivesTracking] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tracking modal state
  const [trackingDrive, setTrackingDrive] = useState(null);
  const [trackingTab, setTrackingTab] = useState('applied');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [res, trackRes] = await Promise.all([
        api.getAnalytics(),
        api.getDrivesTracking()
      ]);
      if (res.success && res.stats) setStats(res.stats);
      if (trackRes.success && trackRes.tracking) setDrivesTracking(trackRes.tracking);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const openTracking = (drive, tab = 'applied') => {
    setTrackingDrive(drive);
    setTrackingTab(tab);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => <div key={i} className="skeleton h-24 rounded-lg" />)}
        </div>
        <div className="skeleton h-64 rounded-lg" />
        <div className="grid grid-cols-2 gap-6">
          <div className="skeleton h-64 rounded-lg" />
          <div className="skeleton h-64 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">

      {/* Page header actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="page-title">Placement Analytics & Tracking Dashboard</h2>
          <p className="text-xs text-ink-400 mt-0.5">Basaveshwar Engineering College · Session 2026–27</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn btn-secondary btn-sm flex items-center gap-1" title="Refresh Live Data">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button onClick={() => setActiveTab('manage-drives')} className="btn btn-primary btn-sm flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Post Drive
          </button>
          <button onClick={() => setActiveTab('manage-sdp')} className="btn btn-secondary btn-sm flex items-center gap-1" title="SDP Management">
            <GraduationCap className="w-3.5 h-3.5" /> SDP
          </button>
          <button onClick={() => setActiveTab('reports')} className="btn btn-secondary btn-sm flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
      </div>

      {/* Real-time KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Students"       value={stats.totalStudents}                           subtitle="Batch 2028"                        icon={Users}      color="blue" />
        <StatCard title="Active Drives"        value={stats.totalDrives}                             subtitle="Campus placement drives"           icon={Briefcase}  color="purple" />
        <StatCard title="Total Applications"   value={stats.totalApplications}                       subtitle="Submitted across drives"           icon={UserCheck}  color="navy" />
        <StatCard title="Placed Students"      value={stats.totalPlaced}                             subtitle="Offers confirmed"                  icon={Award}      color="green" />
        <StatCard title="Placement Percentage" value={`${stats.placementRate}%`}                       subtitle={`${stats.totalPlaced} of ${stats.totalStudents}`} icon={TrendingUp} color="amber" trend="↑" />
      </div>

      {/* REAL-TIME DRIVE-WISE APPLICATION TRACKING TABLE */}
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border-b border-surface-200 gap-3">
          <div>
            <h3 className="section-title flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary-700" />
              Drive-wise Applicant Tracking (Real-Time Live Status)
            </h3>
            <p className="text-xs text-ink-400 mt-0.5">
              Live tracking of who applied vs. who did not apply based on BEC eligibility rules and MongoDB applications
            </p>
          </div>
          <button
            onClick={() => setActiveTab('manage-drives')}
            className="text-xs font-semibold text-primary-600 hover:text-primary-800 flex items-center gap-1"
          >
            Manage Drives <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="tbl w-full text-left">
            <thead>
              <tr>
                <th className="py-3 px-4">Company & Role</th>
                <th className="py-3 px-4">Package & Slot</th>
                <th className="py-3 px-4 text-center">Eligible Students</th>
                <th className="py-3 px-4 text-center">Applied</th>
                <th className="py-3 px-4 text-center">Not Applied</th>
                <th className="py-3 px-4 text-center">Status Breakdown</th>
                <th className="py-3 px-4 text-right">Applicant Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-100">
              {drivesTracking.map((drive) => (
                <tr key={drive.id || drive._id} className="hover:bg-surface-50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg border border-surface-200 bg-surface-50 flex items-center justify-center flex-shrink-0 p-1">
                        <img
                          src={drive.companyLogo}
                          alt={drive.companyName}
                          className="max-h-full max-w-full object-contain"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100';
                          }}
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-ink-900">{drive.companyName}</p>
                        <p className="text-[11px] text-ink-500">{drive.jobTitle || drive.jobRole}</p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="badge badge-amber text-xs font-bold">₹{drive.packageLpa} LPA</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-surface-100 text-ink-600 font-medium">
                        Slot {drive.slot}
                      </span>
                    </div>
                  </td>

                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800">
                      {drive.totalEligible}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-green-50 text-green-800">
                      {drive.totalApplied}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800">
                      {drive.totalNotApplied}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center">
                    <div className="flex items-center justify-center gap-1 text-[11px] flex-wrap">
                      {drive.shortlisted > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold" title="Shortlisted">
                          {drive.shortlisted} SL
                        </span>
                      )}
                      {drive.selected > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-semibold" title="Selected">
                          {drive.selected} SEL
                        </span>
                      )}
                      {drive.rejected > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold" title="Rejected">
                          {drive.rejected} REJ
                        </span>
                      )}
                      {drive.shortlisted === 0 && drive.selected === 0 && drive.rejected === 0 && (
                        <span className="text-ink-400 font-mono text-[10px]">Pending review</span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openTracking(drive, 'applied')}
                        className="btn btn-secondary btn-xs flex items-center gap-1 text-primary-700 hover:bg-primary-50"
                        title="View Applied Candidates"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Applied ({drive.totalApplied})
                      </button>
                      <button
                        onClick={() => openTracking(drive, 'not-applied')}
                        className="btn btn-secondary btn-xs flex items-center gap-1 text-amber-800 border-amber-300 hover:bg-amber-50"
                        title="View Eligible Candidates Who Have Not Applied"
                      >
                        <UserX className="w-3.5 h-3.5 text-amber-700" />
                        Not Applied ({drive.totalNotApplied})
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {drivesTracking.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-ink-400 text-xs">
                    No placement drives recorded in MongoDB. Create a drive to track applicants.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Dept bar chart */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="section-title flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary-700" />
              Department Placement Rates
            </h3>
            <span className="badge badge-gray">Batch 2028</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.departmentStats} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                <XAxis dataKey="department" stroke="#94A3B8" fontSize={9}
                  tickFormatter={v => v.split(' ')[0]} />
                <YAxis stroke="#94A3B8" fontSize={10} domain={[0, 100]} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                  {stats.departmentStats.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top recruiters pie */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="section-title flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary-700" />
              Top Hiring Companies
            </h3>
            <span className="badge badge-gray">Selected hires</span>
          </div>
          <div className="h-56 flex items-center justify-center">
            {stats.topRecruiters.length === 0 ? (
              <p className="text-xs text-ink-400">No placement data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.topRecruiters} dataKey="hires" nameKey="company"
                    cx="50%" cy="50%" outerRadius={80}
                    label={({ company, hires }) => `${company} (${hires})`}
                    labelLine={{ stroke: '#94A3B8' }}
                  >
                    {stats.topRecruiters.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Department breakdown table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-surface-200">
          <h3 className="section-title flex items-center gap-2">
            <Users className="w-4 h-4 text-primary-700" />
            Department-wise Breakdown
          </h3>
          <button
            onClick={() => setActiveTab('student-directory')}
            className="text-xs font-medium text-primary-600 hover:text-primary-800 flex items-center gap-1"
          >
            View Directory <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Department</th>
                <th>Total</th>
                <th>Placed</th>
                <th>Rate</th>
              </tr>
            </thead>
            <tbody>
              {stats.departmentStats.map((dept, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600, color: '#0F172A' }}>{dept.department}</td>
                  <td style={{ fontFamily: 'monospace', color: '#334155' }}>{dept.total}</td>
                  <td style={{ fontFamily: 'monospace', color: '#16A34A', fontWeight: 700 }}>{dept.placed}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-20 bg-surface-200 rounded-full h-1.5 overflow-hidden" style={{ backgroundColor: '#E2E8F0' }}>
                        <div className="h-full rounded-full" style={{ width: `${dept.rate}%`, backgroundColor: '#1E3A5F' }} />
                      </div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A' }}>{dept.rate}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {stats.departmentStats.length === 0 && (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748B', padding: '2rem', fontSize: '0.875rem' }}>No department data available</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Live Tracking Modal */}
      <DriveTrackingModal
        isOpen={!!trackingDrive}
        onClose={() => setTrackingDrive(null)}
        drive={trackingDrive}
        initialTab={trackingTab}
        onDriveUpdated={load}
      />
    </div>
  );
}
