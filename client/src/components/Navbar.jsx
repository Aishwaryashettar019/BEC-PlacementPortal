import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { Bell, LogOut, ChevronDown, Menu, X, Shield, Home } from 'lucide-react';

const PAGE_TITLES = {
  'dashboard': 'Dashboard',
  'profile': 'My Profile',
  'drives': 'Placement Drives',
  'applications': 'My Applications',
  'sdp': 'SDP Trainings',
  'admin-dashboard': 'Analytics Dashboard',
  'manage-drives': 'Manage Drives',
  'student-directory': 'Student Directory',
  'reports': 'Reports & Export',
  'manage-sdp': 'SDP Management',
};

export default function TopBar({ activeTab, sidebarOpen, setSidebarOpen, onLogout, onNavigateHome }) {
  const { user, logout, isOfficer } = useAuth();
  const { notifications } = useNotifications();
  const [showNotif, setShowNotif] = useState(false);
  const [showUser, setShowUser] = useState(false);

  const pageTitle = PAGE_TITLES[activeTab] || 'Portal';

  const roleLabel = user?.role === 'SUPER_ADMIN'
    ? 'Super Admin'
    : (user?.role === 'PLACEMENT_OFFICER' ? 'Placement Officer' : 'Student Candidate');

  const handleSignOut = async () => {
    setShowUser(false);
    await logout();
    if (onLogout) onLogout();
  };

  return (
    <header className="h-14 bg-white border-b border-surface-200 flex items-center justify-between px-4 flex-shrink-0 z-30" style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}>
      {/* Left: hamburger + breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden p-1.5 rounded-md hover:bg-surface-100"
          style={{ color: '#0F172A' }}
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <div>
          <p style={{ fontSize: '0.65rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }} className="hidden sm:block">
            BEC Placement Portal
          </p>
          <h1 style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>{pageTitle}</h1>
        </div>
      </div>

      {/* Right: Home button + role badge + bell + user */}
      <div className="flex items-center gap-3">

        {/* Public Home Navigation Button (Preserves Authentication) */}
        <button
          type="button"
          onClick={() => {
            if (onNavigateHome) onNavigateHome();
            else {
              window.history.pushState({}, '', '/');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 hover:border-[#1E3A5F] hover:bg-slate-100 transition-colors text-slate-700 font-bold text-xs bg-white shadow-xs cursor-pointer group"
          title="Visit Public Portal Home (Keeps you signed in)"
        >
          <Home className="w-3.5 h-3.5 text-[#1E3A5F] group-hover:scale-110 transition-transform" />
          <span className="hidden sm:inline">Home</span>
        </button>

        {/* Role Identity Badge (Read-only, strictly from verified JWT) */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border"
          style={{
            borderColor: isOfficer ? '#DBEAFE' : '#DCFCE7',
            backgroundColor: isOfficer ? '#EFF6FF' : '#F0FDF4',
            color: isOfficer ? '#1E3A5F' : '#15803D',
            fontSize: '0.72rem',
            fontWeight: 700
          }}
        >
          <Shield className="w-3 h-3" />
          <span>{roleLabel}</span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotif(!showNotif); setShowUser(false); }}
            className="p-2 rounded-md hover:bg-surface-100 relative"
            style={{ color: '#0F172A' }}
            aria-label="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" style={{ color: '#334155' }} />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: '#DC2626' }} />
            )}
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg border shadow-lg z-50 animate-fadeIn" style={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }}>
              <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#E2E8F0' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A' }}>Notifications</span>
                <span className="badge badge-blue">{notifications.length}</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: '#F1F5F9' }}>
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-xs text-center" style={{ color: '#64748B' }}>No new notifications</p>
                ) : notifications.map((n) => (
                  <div key={n.id} className="px-4 py-3 hover:bg-surface-50">
                    <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F172A' }}>{n.title}</p>
                    <p style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.25rem', lineHeight: 1.4 }}>{n.message}</p>
                    <p style={{ fontSize: '0.65rem', color: '#94A3B8', marginTop: '0.25rem', fontFamily: 'monospace' }}>{n.date}</p>
                  </div>
                ))}
              </div>
              <div className="px-4 py-2 border-t" style={{ borderColor: '#F1F5F9' }}>
                <button onClick={() => setShowNotif(false)} style={{ fontSize: '0.75rem', color: '#1E3A5F', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User menu */}
        {user && (
          <div className="relative">
            <button
              onClick={() => { setShowUser(!showUser); setShowNotif(false); }}
              className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-surface-100 transition-colors"
            >
              <img
                src={user.avatar || '/bec_logo_emblem.png'}
                alt={user.name}
                className="w-7 h-7 rounded-full object-cover border"
                style={{ borderColor: '#CBD5E1' }}
              />
              <div className="hidden md:block text-left">
                <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }} className="max-w-[140px] truncate">{user.name}</p>
                <p style={{ fontSize: '0.65rem', color: '#64748B', fontWeight: 600 }}>{roleLabel}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5" style={{ color: '#475569' }} />
            </button>

            {showUser && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg border shadow-lg z-50 animate-fadeIn py-1" style={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }}>
                <div className="px-4 py-3 border-b" style={{ borderColor: '#F1F5F9' }}>
                  <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A' }} className="truncate">{user.name}</p>
                  <p style={{ fontSize: '0.65rem', color: '#64748B' }} className="truncate">{user.email}</p>
                  <div className="mt-1">
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '0.6rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.4rem',
                        borderRadius: '4px',
                        backgroundColor: isOfficer ? '#EFF6FF' : '#F0FDF4',
                        color: isOfficer ? '#1E3A5F' : '#15803D'
                      }}
                    >
                      {roleLabel}
                    </span>
                  </div>
                </div>
                <div className="py-1 border-b" style={{ borderColor: '#F1F5F9' }}>
                  <button
                    onClick={() => {
                      setShowUser(false);
                      if (onNavigateHome) onNavigateHome();
                      else {
                        window.history.pushState({}, '', '/');
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }
                    }}
                    className="w-full text-left px-4 py-2 flex items-center gap-2 hover:bg-slate-50 transition-colors text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-slate-500" />
                    Public Home Page
                  </button>
                </div>
                <div className="mt-1">
                  <button
                    onClick={handleSignOut}
                    className="w-full text-left px-4 py-2.5 flex items-center gap-2 hover:bg-red-50 transition-colors"
                    style={{ fontSize: '0.75rem', color: '#DC2626', backgroundColor: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
