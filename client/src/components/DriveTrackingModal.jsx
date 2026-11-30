import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import { api } from '../services/api';
import { useNotifications } from '../context/NotificationContext';
import {
  Users, UserCheck, UserX, Search, Download, CheckCircle2,
  XCircle, Clock, Filter, AlertCircle, RefreshCw, Award
} from 'lucide-react';

export default function DriveTrackingModal({ isOpen, onClose, drive, initialTab = 'applied', onDriveUpdated }) {
  const { showToast } = useNotifications();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [appliedData, setAppliedData] = useState({ counts: {}, applications: [] });
  const [notAppliedData, setNotAppliedData] = useState({ metrics: {}, notAppliedStudents: [] });

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');

  useEffect(() => {
    if (isOpen && drive) {
      setActiveTab(initialTab);
      loadTrackingData();
    }
  }, [isOpen, drive, initialTab]);

  const loadTrackingData = async () => {
    if (!drive) return;
    setLoading(true);
    try {
      const driveId = drive.id || drive._id;
      const [appRes, notAppRes] = await Promise.all([
        api.getDriveApplications(driveId),
        api.getDriveNotApplied(driveId)
      ]);

      if (appRes.success) setAppliedData(appRes);
      if (notAppRes.success) setNotAppliedData(notAppRes);
    } catch (err) {
      console.error('Failed to load tracking data:', err);
      showToast('Error', 'Failed to load drive tracking details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (applicationId, newStatus) => {
    setUpdatingId(applicationId);
    try {
      const res = await api.updateApplicationStatus(
        applicationId,
        newStatus,
        `Stage updated to ${newStatus} by Placement Officer`
      );
      if (res.success) {
        const notifStatus = res.emailSent ? ' · Email notification sent' : '';
        showToast('Updated', `Applicant status set to ${newStatus}${notifStatus}`, 'success');
        await loadTrackingData();
        if (onDriveUpdated) onDriveUpdated();
      }

    } catch (err) {
      showToast('Error', err.message || 'Failed to update applicant status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Export Not Applied Students to CSV
  const exportNotAppliedCSV = () => {
    const list = notAppliedData.notAppliedStudents || [];
    if (list.length === 0) {
      showToast('Notice', 'No unapplied eligible students to export.', 'info');
      return;
    }

    const headers = ['USN', 'Full Name', 'College Email', 'Phone', 'Department', 'CGPA', 'Active Backlogs', 'Placement Status'];
    const rows = list.map(s => [
      s.usn || '',
      `"${(s.fullName || '').replace(/"/g, '""')}"`,
      `"${(s.email || s.collegeEmail || '').replace(/"/g, '""')}"`,
      `"${(s.phone || '').replace(/"/g, '""')}"`,
      `"${(s.department || '').replace(/"/g, '""')}"`,
      s.cgpa || 0,
      s.backlogs ?? 0,
      s.placementStatus || 'Unplaced'
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${(drive.companyName || 'Drive').replace(/\s+/g, '_')}_Eligible_Not_Applied.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Export Complete', `Exported ${list.length} eligible unapplied candidates to CSV`, 'success');
  };

  // Export Applied Students to CSV
  const exportAppliedCSV = () => {
    const list = appliedData.applications || [];
    if (list.length === 0) {
      showToast('Notice', 'No applicants to export.', 'info');
      return;
    }

    const headers = ['USN', 'Candidate Name', 'Email', 'Phone', 'Department', 'CGPA', 'Application Date', 'Status', 'Remarks'];
    const rows = list.map(a => [
      a.usn || '',
      `"${(a.studentName || '').replace(/"/g, '""')}"`,
      `"${(a.email || a.collegeEmail || '').replace(/"/g, '""')}"`,
      `"${(a.phone || '').replace(/"/g, '""')}"`,
      `"${(a.department || '').replace(/"/g, '""')}"`,
      a.cgpa || 0,
      a.appliedDate || '',
      a.status || 'APPLIED',
      `"${(a.remarks || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${(drive.companyName || 'Drive').replace(/\s+/g, '_')}_Applicants.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Export Complete', `Exported ${list.length} applicants to CSV`, 'success');
  };

  if (!drive) return null;

  // Filter Applied List
  const filteredApplicants = (appliedData.applications || []).filter(a => {
    const q = searchQuery.toLowerCase();
    const matchQ = !q || (a.studentName && a.studentName.toLowerCase().includes(q)) || (a.usn && a.usn.toLowerCase().includes(q));
    const matchStatus = statusFilter === 'ALL' || (a.status && a.status.toUpperCase() === statusFilter.toUpperCase());
    return matchQ && matchStatus;
  });

  // Filter Not Applied List
  const filteredNotApplied = (notAppliedData.notAppliedStudents || []).filter(s => {
    const q = searchQuery.toLowerCase();
    const matchQ = !q || (s.fullName && s.fullName.toLowerCase().includes(q)) || (s.usn && s.usn.toLowerCase().includes(q));
    const matchDept = deptFilter === 'ALL' || (s.department && s.department.toLowerCase().includes(deptFilter.toLowerCase()));
    return matchQ && matchDept;
  });

  const eligibleCount = notAppliedData.metrics?.eligibleCount ?? (drive.totalEligible || 0);
  const appliedCount = appliedData.applications?.length ?? (drive.totalApplied || 0);
  const notAppliedCount = notAppliedData.metrics?.notAppliedCount ?? (drive.totalNotApplied || 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Drive Applicant Tracking — ${drive.companyName}`}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Drive Info Summary Banner */}
        <div className="p-4 rounded-xl border border-surface-200 bg-surface-50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base font-bold text-ink-900">{drive.companyName}</h4>
              <span className="badge badge-amber font-semibold">₹{drive.packageLpa} LPA</span>
              {drive.slot && <span className="badge badge-blue">Slot {drive.slot} ({drive.slotLabel || 'Standard'})</span>}
            </div>
            <p className="text-xs text-primary-700 font-medium mt-0.5">{drive.jobTitle || drive.jobRole}</p>
            <p className="text-xs text-ink-500 mt-1 font-mono">
              Min CGPA: <span className="font-semibold text-ink">{drive.minCgpa}</span> · Max Backlogs: <span className="font-semibold text-ink">{drive.maxBacklogs || 0}</span> · Deadline: {drive.deadline || 'Open'}
            </p>
          </div>

          {/* Real-time KPI summary badges */}
          <div className="flex items-center gap-3">
            <div className="px-3 py-2 rounded-lg bg-white border border-surface-200 text-center shadow-sm">
              <p className="text-[10px] uppercase font-bold text-ink-400">Total Eligible</p>
              <p className="text-lg font-bold text-primary-800">{eligibleCount}</p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-center shadow-sm">
              <p className="text-[10px] uppercase font-bold text-blue-600">Applied</p>
              <p className="text-lg font-bold text-blue-700">{appliedCount}</p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-center shadow-sm">
              <p className="text-[10px] uppercase font-bold text-amber-700">Not Applied</p>
              <p className="text-lg font-bold text-amber-800">{notAppliedCount}</p>
            </div>
          </div>
        </div>

        {/* Tab Switcher & Action Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1 border-b border-surface-200 sm:border-0">
            <button
              onClick={() => { setActiveTab('applied'); setSearchQuery(''); }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all ${
                activeTab === 'applied'
                  ? 'bg-primary-700 text-white shadow-sm'
                  : 'text-ink-600 hover:bg-surface-100'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Who Applied ({appliedCount})
            </button>
            <button
              onClick={() => { setActiveTab('not-applied'); setSearchQuery(''); }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all ${
                activeTab === 'not-applied'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-ink-600 hover:bg-surface-100'
              }`}
            >
              <UserX className="w-4 h-4" />
              Who Did Not Apply ({notAppliedCount})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadTrackingData}
              disabled={loading}
              className="btn btn-secondary btn-xs flex items-center gap-1"
              title="Refresh live data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {activeTab === 'applied' ? (
              <button onClick={exportAppliedCSV} className="btn btn-secondary btn-xs flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> Export Applied CSV
              </button>
            ) : (
              <button onClick={exportNotAppliedCSV} className="btn btn-secondary btn-xs flex items-center gap-1 text-amber-800 border-amber-300 hover:bg-amber-50">
                <Download className="w-3.5 h-3.5 text-amber-700" /> Export Not Applied CSV
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2 p-2 bg-surface-50 rounded-lg border border-surface-200">
          <div className="relative flex-1 w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              placeholder={activeTab === 'applied' ? "Search applicants by name or USN..." : "Search unapplied eligible students..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-surface-200 bg-white focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {activeTab === 'applied' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs py-1.5 px-3 rounded-md border border-surface-200 bg-white text-ink-700"
            >
              <option value="ALL">All Application Statuses</option>
              <option value="APPLIED">Applied (Pending)</option>
              <option value="SHORTLISTED">Shortlisted</option>
              <option value="SELECTED">Selected / Offered</option>
              <option value="REJECTED">Rejected</option>
            </select>
          )}

          {activeTab === 'not-applied' && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs py-1.5 px-3 rounded-md border border-surface-200 bg-white text-ink-700"
            >
              <option value="ALL">All Departments</option>
              <option value="Information Science">Information Science & Engineering</option>
              <option value="Computer Science">Computer Science & Engineering</option>
              <option value="Electronics">Electronics & Communication</option>
              <option value="Electrical">Electrical & Electronics</option>
              <option value="Mechanical">Mechanical Engineering</option>
              <option value="Civil">Civil Engineering</option>
            </select>
          )}
        </div>

        {/* TAB 1: APPLIED CANDIDATES */}
        {activeTab === 'applied' && (
          <div className="space-y-3">
            {loading ? (
              <div className="py-12 text-center text-ink-400">
                <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-2" />
                <p className="text-xs">Loading applicants from MongoDB...</p>
              </div>
            ) : filteredApplicants.length === 0 ? (
              <div className="card p-10 text-center border-dashed border-2 border-surface-200">
                <AlertCircle className="w-8 h-8 text-ink-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-ink-700">No applicants found</p>
                <p className="text-xs text-ink-400 mt-1">
                  {searchQuery || statusFilter !== 'ALL'
                    ? 'No candidates match the selected filters.'
                    : 'No students have applied to this placement drive yet.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-surface-200 max-h-96">
                <table className="tbl w-full text-left">
                  <thead className="sticky top-0 bg-surface-100 z-10">
                    <tr>
                      <th className="py-2.5 px-3 text-xs">USN</th>
                      <th className="py-2.5 px-3 text-xs">Candidate Name</th>
                      <th className="py-2.5 px-3 text-xs">Department</th>
                      <th className="py-2.5 px-3 text-xs">CGPA</th>
                      <th className="py-2.5 px-3 text-xs">Applied Date</th>
                      <th className="py-2.5 px-3 text-xs">Status</th>
                      <th className="py-2.5 px-3 text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {filteredApplicants.map((app) => (
                      <tr key={app.id || app._id} className="hover:bg-surface-50 transition-colors">
                        <td className="py-2 px-3 font-mono text-xs font-semibold text-primary-700">
                          {app.usn}
                        </td>
                        <td className="py-2 px-3">
                          <p className="text-xs font-semibold text-ink-900">{app.studentName}</p>
                          <p className="text-[11px] text-ink-400">{app.email || app.collegeEmail}</p>
                        </td>
                        <td className="py-2 px-3 text-xs text-ink-600">
                          {app.department}
                        </td>
                        <td className="py-2 px-3 text-xs font-semibold text-ink-800">
                          {app.cgpa !== undefined ? Number(app.cgpa).toFixed(2) : '-'}
                        </td>
                        <td className="py-2 px-3 text-xs text-ink-500 font-mono">
                          {app.appliedDate || 'Recent'}
                        </td>
                        <td className="py-2 px-3">
                          <StatusBadge status={app.status || 'APPLIED'} />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              onClick={() => handleStatusUpdate(app.id || app._id, 'Shortlisted')}
                              disabled={updatingId === (app.id || app._id)}
                              className="px-2 py-1 text-[11px] font-medium rounded bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors disabled:opacity-50"
                            >
                              Shortlist
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(app.id || app._id, 'Selected')}
                              disabled={updatingId === (app.id || app._id)}
                              className="px-2 py-1 text-[11px] font-medium rounded bg-green-50 text-green-700 hover:bg-green-100 transition-colors disabled:opacity-50"
                            >
                              Select
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(app.id || app._id, 'Rejected')}
                              disabled={updatingId === (app.id || app._id)}
                              className="px-2 py-1 text-[11px] font-medium rounded bg-red-50 text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: NOT APPLIED (ELIGIBLE) CANDIDATES */}
        {activeTab === 'not-applied' && (
          <div className="space-y-3">
            <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span>
                These <strong>{filteredNotApplied.length}</strong> students meet all academic, backlog, and placement slot criteria for <strong>{drive.companyName}</strong>, but have <em>not yet submitted</em> an application.
              </span>
              <button onClick={exportNotAppliedCSV} className="text-xs font-semibold text-amber-800 underline hover:text-amber-950 flex-shrink-0 ml-3">
                Download Outreach List
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-ink-400">
                <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-2" />
                <p className="text-xs">Computing real-time eligibility across MongoDB student records...</p>
              </div>
            ) : filteredNotApplied.length === 0 ? (
              <div className="card p-10 text-center border-dashed border-2 border-surface-200">
                <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-ink-700">All eligible students have applied!</p>
                <p className="text-xs text-ink-400 mt-1">
                  100% of eligible candidates have successfully registered for this drive.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-surface-200 max-h-96">
                <table className="tbl w-full text-left">
                  <thead className="sticky top-0 bg-surface-100 z-10">
                    <tr>
                      <th className="py-2.5 px-3 text-xs">USN</th>
                      <th className="py-2.5 px-3 text-xs">Eligible Student</th>
                      <th className="py-2.5 px-3 text-xs">Department</th>
                      <th className="py-2.5 px-3 text-xs">CGPA</th>
                      <th className="py-2.5 px-3 text-xs">Backlogs</th>
                      <th className="py-2.5 px-3 text-xs">Phone</th>
                      <th className="py-2.5 px-3 text-xs">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {filteredNotApplied.map((student) => (
                      <tr key={student.id || student._id} className="hover:bg-surface-50 transition-colors">
                        <td className="py-2 px-3 font-mono text-xs font-semibold text-primary-700">
                          {student.usn}
                        </td>
                        <td className="py-2 px-3">
                          <p className="text-xs font-semibold text-ink-900">{student.fullName}</p>
                          <p className="text-[11px] text-ink-400">{student.email || student.collegeEmail}</p>
                        </td>
                        <td className="py-2 px-3 text-xs text-ink-600">
                          {student.department}
                        </td>
                        <td className="py-2 px-3 text-xs font-semibold text-ink-800">
                          {student.cgpa !== undefined ? Number(student.cgpa).toFixed(2) : '-'}
                        </td>
                        <td className="py-2 px-3 text-xs">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            (student.backlogs || 0) === 0 ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            {student.backlogs ?? 0}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-xs font-mono text-ink-600">
                          {student.phone || '—'}
                        </td>
                        <td className="py-2 px-3 text-xs">
                          <span className="badge badge-amber text-[10px]">Not Applied</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-surface-200">
          <button onClick={onClose} className="btn btn-secondary btn-sm">
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
