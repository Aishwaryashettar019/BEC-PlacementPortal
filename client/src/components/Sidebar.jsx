import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  UserCircle,
  Briefcase,
  FileText,
  Users,
  FileSpreadsheet,
  GraduationCap,
  Home
} from 'lucide-react';

const STUDENT_NAV = [
  { id: 'dashboard',    label: 'Dashboard',               path: '/student/dashboard',    icon: LayoutDashboard },
  { id: 'profile',      label: 'My Profile',              path: '/student/profile',      icon: UserCircle },
  { id: 'drives',       label: 'Placement Drives',        path: '/student/drives',       icon: Briefcase },
  { id: 'applications', label: 'My Applications',         path: '/student/applications', icon: FileText },
  { id: 'sdp',          label: 'SDP Trainings',           path: '/student/sdp',          icon: GraduationCap },
];

const ADMIN_NAV = [
  { id: 'admin-dashboard',   label: 'Dashboard',        path: '/admin/dashboard',        icon: LayoutDashboard },
  { id: 'manage-drives',     label: 'Manage Drives',    path: '/admin/manage-drives',    icon: Briefcase },
  { id: 'student-directory', label: 'Student Directory', path: '/admin/student-directory', icon: Users },
  { id: 'reports',           label: 'Reports & Export', path: '/admin/reports',           icon: FileSpreadsheet },
  { id: 'manage-sdp',        label: 'SDP Management',   path: '/admin/sdp',               icon: GraduationCap },
];

export default function Sidebar({ activeTab, onSelectTab, open, setOpen, onNavigateHome }) {
  const { user, isOfficer } = useAuth();
  const isElevated = isOfficer || user?.role === 'PLACEMENT_OFFICER' || user?.role === 'SUPER_ADMIN';
  const navItems = isElevated ? ADMIN_NAV : STUDENT_NAV;

  const roleTitle = user?.role === 'SUPER_ADMIN'
    ? 'Super Administration'
    : (user?.role === 'PLACEMENT_OFFICER' ? 'TPO Administration' : 'Student Candidate');

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-full z-30 flex flex-col
          transition-all duration-200 ease-in-out
          ${open ? 'w-60' : 'w-0 lg:w-60'}
          overflow-hidden
        `}
        style={{ backgroundColor: '#FFFFFF', borderRight: '1px solid #E2E8F0' }}
      >

        {/* Logo / Branding */}
        <div className="h-14 flex items-center gap-3 px-4 flex-shrink-0" style={{ borderBottom: '1px solid #E2E8F0' }}>
          <img
            src="/bec_logo_emblem.png"
            alt="BEC Bagalkote Logo"
            className="w-8 h-8 object-contain flex-shrink-0"
          />
          <div className="min-w-0">
            <p style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.2 }} className="truncate">
              BEC PlacementPortal
            </p>
            <p style={{ fontSize: '0.62rem', color: '#64748B' }} className="truncate">
              Basaveshwar Engg. College
            </p>
          </div>
        </div>

        {/* Role chip */}
        <div className="px-3 pt-4 pb-2">
          <div
            style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              padding: '0.375rem 0.625rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.375rem',
              backgroundColor: isElevated ? '#EFF6FF' : '#F0FDF4',
              color: isElevated ? '#1E3A5F' : '#15803D',
              border: isElevated ? '1px solid #DBEAFE' : '1px solid #DCFCE7'
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '9999px', backgroundColor: isElevated ? '#2563EB' : '#16A34A' }} />
            {roleTitle}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          <p style={{ fontSize: '0.62rem', textTransform: 'uppercase', fontWeight: 700, color: '#64748B', letterSpacing: '0.08em', padding: '0.5rem 0.5rem 0.25rem' }}>
            {isElevated ? 'Administration' : 'Student Navigation'}
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (onSelectTab) onSelectTab(item.id, item.path);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.625rem 0.75rem',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#FFFFFF' : '#334155',
                  backgroundColor: isActive ? '#1E3A5F' : 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.12s'
                }}
              >
                <Icon style={{ width: '1rem', height: '1rem', flexShrink: 0, color: isActive ? '#FFFFFF' : '#475569' }} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quick Link to Public Portal Home */}
        <div className="px-3 py-2" style={{ borderTop: '1px solid #F1F5F9' }}>
          <button
            type="button"
            onClick={() => {
              if (onNavigateHome) onNavigateHome();
              else {
                window.history.pushState({}, '', '/');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
              setOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-bold text-slate-600 hover:text-[#1E3A5F] hover:bg-slate-100 transition-colors cursor-pointer group"
            title="Return to Public Placement Portal Home (Keeps you signed in)"
          >
            <Home style={{ width: '1rem', height: '1rem', flexShrink: 0, color: '#1E3A5F' }} className="group-hover:scale-110 transition-transform" />
            <span>Public Home</span>
          </button>
        </div>

        {/* Footer: college accreditation */}
        <div className="px-4 py-4 flex-shrink-0" style={{ borderTop: '1px solid #E2E8F0' }}>
          <p style={{ fontSize: '0.65rem', color: '#64748B', lineHeight: 1.5 }}>
            <span style={{ fontWeight: 700, color: '#334155' }}>NAAC 'A' Grade</span> · AICTE Approved<br />
            Affiliated to VTU Belagavi · ESTD 1963
          </p>
          <p style={{ fontSize: '0.62rem', color: '#94A3B8', marginTop: '0.375rem', fontFamily: 'monospace' }}>Graduation Batch 2028</p>
        </div>
      </aside>
    </>
  );
}
