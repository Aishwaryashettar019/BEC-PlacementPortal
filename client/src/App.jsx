import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import TopBar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/ErrorBoundary';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentProfile from './pages/student/StudentProfile';
import DrivesPage from './pages/student/DrivesPage';
import MyApplications from './pages/student/MyApplications';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageDrives from './pages/admin/ManageDrives';
import StudentDirectory from './pages/admin/StudentDirectory';
import ReportsPage from './pages/admin/ReportsPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import StudentSDPPage from './pages/student/StudentSDPPage';
import ManageSDP from './pages/admin/ManageSDP';
import PublicSDPPage from './pages/PublicSDPPage';
import SDPDetailsPage from './pages/SDPDetailsPage';

// 403 Forbidden Component for Unauthorized Route Access
function AccessDenied403({ user, onRedirectHome }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-red-200 p-8 text-center space-y-6 animate-fadeIn">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-100 flex items-center justify-center text-red-600">
          <ShieldAlert className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-red-100 text-red-700">
            HTTP 403 · Access Denied
          </span>
          <h2 className="text-xl font-bold text-slate-900">
            Unauthorized Portal Access
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You are signed in as <strong className="text-slate-800">{user?.name || 'Student'}</strong> with role{' '}
            <span className="inline-block px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-800">
              {user?.role || 'STUDENT'}
            </span>.
            This section is strictly restricted to Placement Officers and Administrators.
          </p>
        </div>

        <div className="pt-2">
          <button
            onClick={onRedirectHome}
            className="w-full py-2.5 px-4 rounded-lg font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md transition-all"
            style={{ backgroundColor: '#1E3A5F' }}
          >
            <Home className="w-4 h-4" />
            <span>Return to Student Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function MainApp() {
  const { user, isStudent, isOfficer } = useAuth();

  // Parse path to route state
  const parsePath = (pathname) => {
    const p = (pathname || '').toLowerCase();
    if (p === '/' || p === '') return { view: 'landing' };
    if (p.startsWith('/login')) return { view: 'login' };
    if (p.startsWith('/register')) return { view: 'register' };
    if (p.startsWith('/reset-password') || p.startsWith('/setup-password')) return { view: 'reset-password' };
    // Public SDP listing page (accessible without login)
    if (p === '/sdps' || p === '/programs' || p === '/skill-development') return { view: 'public-sdp' };

    // Dedicated SDP Details Page (/sdp/:id or /sdps/:id)
    if (p.startsWith('/sdp/') || p.startsWith('/sdps/')) {
      const parts = pathname.split('/').filter(Boolean);
      const sdpId = parts[1];
      if (sdpId) {
        return { view: 'sdp-details', sdpId, path: pathname };
      }
      return { view: 'public-sdp' };
    }

    // Student routes
    if (p === '/student' || p === '/student/dashboard') return { view: 'app', tab: 'dashboard', roleNeeded: 'STUDENT', path: '/student/dashboard' };
    if (p === '/student/profile') return { view: 'app', tab: 'profile', roleNeeded: 'STUDENT', path: '/student/profile' };
    if (p === '/student/drives') return { view: 'app', tab: 'drives', roleNeeded: 'STUDENT', path: '/student/drives' };
    if (p === '/student/applications') return { view: 'app', tab: 'applications', roleNeeded: 'STUDENT', path: '/student/applications' };
    if (p === '/student/sdp' || p === '/student/sdps' || p === '/sdp') return { view: 'app', tab: 'sdp', roleNeeded: 'STUDENT', path: '/student/sdp' };
    if (p === '/student/notifications') return { view: 'app', tab: 'dashboard', roleNeeded: 'STUDENT', path: '/student/dashboard' };
    if (p.startsWith('/student/')) return { view: 'app', tab: 'dashboard', roleNeeded: 'STUDENT', path: '/student/dashboard' };

    // Admin & Placement Officer routes
    if (p === '/admin' || p === '/admin/dashboard' || p === '/placement-officer' || p === '/officer') {
      return { view: 'app', tab: 'admin-dashboard', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/dashboard' };
    }
    if (p === '/admin/manage-drives' || p === '/admin/drives' || p === '/placement-officer/manage-drives' || p === '/officer/manage-drives') {
      return { view: 'app', tab: 'manage-drives', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/manage-drives' };
    }
    if (p === '/admin/student-directory' || p === '/admin/students' || p === '/placement-officer/student-directory' || p === '/officer/student-directory') {
      return { view: 'app', tab: 'student-directory', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/student-directory' };
    }
    if (p === '/admin/reports' || p === '/placement-officer/reports' || p === '/officer/reports') {
      return { view: 'app', tab: 'reports', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/reports' };
    }
    if (p === '/admin/sdp' || p === '/admin/sdps' || p === '/admin/manage-sdp' || p === '/placement-officer/sdp' || p === '/officer/sdp') {
      return { view: 'app', tab: 'manage-sdp', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/sdp' };
    }

    if (p.startsWith('/admin') || p.startsWith('/placement-officer') || p.startsWith('/officer')) {
      return { view: 'app', tab: 'admin-dashboard', roleNeeded: 'PLACEMENT_OFFICER', path: '/admin/dashboard' };
    }

    // Default fallback
    return { view: 'landing' };
  };

  const [currentRoute, setCurrentRoute] = useState(() => parsePath(typeof window !== 'undefined' ? window.location.pathname : '/'));
  const [loginRole, setLoginRole] = useState('student');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Synchronize on browser Back/Forward (popstate)
  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(parsePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path, newTab = null) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    const parsed = parsePath(path);
    if (newTab) parsed.tab = newTab;
    setCurrentRoute(parsed);
  };

  const handleTabChange = (tabId, tabPath) => {
    navigateTo(tabPath || (isOfficer ? `/admin/${tabId}` : `/student/${tabId}`), tabId);
  };

  // ── ROUTE GUARDS & ACCESS CONTROL ─────────────────────────────────

  // Reset Password view (accessible to anyone with a valid token)
  if (currentRoute.view === 'reset-password') {
    return (
      <ResetPasswordPage
        onNavigateHome={() => navigateTo('/')}
        onNavigateLogin={() => navigateTo('/login')}
      />
    );
  }

  // Dedicated SDP Details Page (accessible whether signed in or not)
  if (currentRoute.view === 'sdp-details') {
    const searchParams = new URLSearchParams(window.location.search);
    const autoAction = searchParams.get('action');
    return (
      <SDPDetailsPage
        sdpId={currentRoute.sdpId}
        autoAction={autoAction}
        onNavigateHome={() => navigateTo('/')}
        onNavigateBack={() => {
          if (isStudent) {
            navigateTo('/student/sdp', 'sdp');
          } else if (isOfficer) {
            navigateTo('/admin/sdp', 'manage-sdp');
          } else {
            navigateTo('/sdps');
          }
        }}
        onNavigateLogin={(returnPath) => {
          navigateTo(`/login?redirect=${encodeURIComponent(returnPath || `/sdp/${currentRoute.sdpId}`)}`);
        }}
      />
    );
  }

  // 1. Unauthenticated user accessing protected route -> Redirect to /login
  if (!user && currentRoute.view === 'app') {
    return (
      <LoginPage
        initialRole={loginRole}
        onNavigateHome={() => navigateTo('/')}
        onNavigateRegister={() => navigateTo('/register')}
        onLoginSuccess={(role, redirectUrl) => {
          if (role === 'officer' || role === 'PLACEMENT_OFFICER') {
            navigateTo('/admin/dashboard', 'admin-dashboard');
          } else if (redirectUrl) {
            navigateTo(redirectUrl);
          } else {
            navigateTo('/student/dashboard', 'dashboard');
          }
        }}
      />
    );
  }

  // 2. Unauthenticated views
  if (!user) {
    if (currentRoute.view === 'login') {
      return (
        <LoginPage
          initialRole={loginRole}
          onNavigateHome={() => navigateTo('/')}
          onNavigateRegister={() => navigateTo('/register')}
          onLoginSuccess={(role, redirectUrl) => {
            if (role === 'officer' || role === 'PLACEMENT_OFFICER') {
              navigateTo('/admin/dashboard', 'admin-dashboard');
            } else if (redirectUrl) {
              navigateTo(redirectUrl);
            } else {
              navigateTo('/student/dashboard', 'dashboard');
            }
          }}
        />
      );
    }

    if (currentRoute.view === 'register') {
      return (
        <RegisterPage
          onNavigateLogin={() => navigateTo('/login')}
          onRegisterSuccess={() => navigateTo('/student/dashboard', 'dashboard')}
        />
      );
    }

    // Public SDP listing page (no login required)
    if (currentRoute.view === 'public-sdp') {
      return (
        <PublicSDPPage
          onNavigateHome={() => navigateTo('/')}
          onNavigateLogin={(returnPath) => navigateTo(`/login?redirect=${encodeURIComponent(returnPath || '/sdps')}`)}
          onGoToDashboard={() => navigateTo('/')}
          onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)}
        />
      );
    }

    // Default landing page
    return (
      <LandingPage
        onGetStarted={() => navigateTo('/login')}
        onLoginClick={(role = 'student') => {
          setLoginRole(role);
          navigateTo('/login');
        }}
        onViewAllSDP={() => navigateTo('/sdps')}
        onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)}
      />
    );
  }

  // 3. Authenticated user visiting login or register -> Redirect to destination or dashboard
  if (user && (currentRoute.view === 'login' || currentRoute.view === 'register')) {
    const searchParams = new URLSearchParams(window.location.search);
    const redirectParam = searchParams.get('redirect');
    const safeRedirect = redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//') ? redirectParam : null;

    if (safeRedirect) {
      navigateTo(safeRedirect);
      return null;
    }

    const defaultPath = isOfficer ? '/admin/dashboard' : '/student/dashboard';
    const defaultTab = isOfficer ? 'admin-dashboard' : 'dashboard';
    if (window.location.pathname !== defaultPath) {
      window.history.replaceState({}, '', defaultPath);
    }
    currentRoute.view = 'app';
    currentRoute.tab = defaultTab;
  }

  // Public SDP page accessible even when signed in
  if (currentRoute.view === 'public-sdp') {
    return (
      <PublicSDPPage
        onNavigateHome={() => navigateTo('/')}
        onNavigateLogin={(returnPath) => navigateTo(`/login?redirect=${encodeURIComponent(returnPath || '/sdps')}`)}
        onGoToDashboard={() => navigateTo(isOfficer ? '/admin/dashboard' : '/student/dashboard', isOfficer ? 'admin-dashboard' : 'dashboard')}
        onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)}
      />
    );
  }

  // If authenticated user visits public landing page ('/'), allow them to view it with active session intact
  if (user && currentRoute.view === 'landing') {
    return (
      <LandingPage
        user={user}
        onGoToDashboard={() => navigateTo(isOfficer ? '/admin/dashboard' : '/student/dashboard', isOfficer ? 'admin-dashboard' : 'dashboard')}
        onGetStarted={() => navigateTo(isOfficer ? '/admin/dashboard' : '/student/dashboard', isOfficer ? 'admin-dashboard' : 'dashboard')}
        onLoginClick={() => navigateTo(isOfficer ? '/admin/dashboard' : '/student/dashboard', isOfficer ? 'admin-dashboard' : 'dashboard')}
        onViewAllSDP={() => navigateTo('/sdps')}
        onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)}
      />
    );
  }

  // 4. ROLE ENFORCEMENT: STUDENT attempting to access Placement Officer pages -> 403 Forbidden
  if (user && isStudent && currentRoute.roleNeeded === 'PLACEMENT_OFFICER') {
    return (
      <AccessDenied403
        user={user}
        onRedirectHome={() => navigateTo('/student/dashboard', 'dashboard')}
      />
    );
  }

  // 5. ROLE ENFORCEMENT: PLACEMENT_OFFICER accessing student-only route -> Redirect to admin dashboard
  if (user && isOfficer && currentRoute.roleNeeded === 'STUDENT') {
    if (window.location.pathname !== '/admin/dashboard') {
      window.history.replaceState({}, '', '/admin/dashboard');
    }
  }

  // Determine active tab based on role and parsed route
  let activeTab = currentRoute.tab;
  if (isOfficer) {
    if (!['admin-dashboard', 'manage-drives', 'student-directory', 'reports', 'manage-sdp'].includes(activeTab)) {
      activeTab = 'admin-dashboard';
    }
  } else {
    if (!['dashboard', 'profile', 'drives', 'applications', 'sdp'].includes(activeTab)) {
      activeTab = 'dashboard';
    }
  }

  // ── Authenticated Shell ───────────────────────────────────────────
  return (
    <div className="min-h-screen flex" style={{ backgroundColor: '#F8FAFC' }}>
      {/* Fixed Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        open={sidebarOpen}
        setOpen={setSidebarOpen}
        onNavigateHome={() => navigateTo('/')}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen lg:ml-60">
        <TopBar
          activeTab={activeTab}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          onLogout={() => navigateTo('/login')}
          onNavigateHome={() => navigateTo('/')}
        />

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto animate-fadeIn" style={{ backgroundColor: '#F8FAFC' }}>
          {/* Student pages */}
          {isStudent && activeTab === 'dashboard'    && <StudentDashboard setActiveTab={(t) => handleTabChange(t, `/student/${t}`)} onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)} />}
          {isStudent && activeTab === 'profile'      && <StudentProfile />}
          {isStudent && activeTab === 'drives'       && <DrivesPage />}
          {isStudent && activeTab === 'applications' && <MyApplications />}
          {isStudent && activeTab === 'sdp'          && <StudentSDPPage onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)} />}

          {/* Placement Officer pages */}
          {isOfficer && activeTab === 'admin-dashboard'   && <AdminDashboard setActiveTab={(t) => handleTabChange(t, `/admin/${t}`)} />}
          {isOfficer && activeTab === 'manage-drives'     && <ManageDrives />}
          {isOfficer && activeTab === 'student-directory' && <StudentDirectory />}
          {isOfficer && activeTab === 'reports'           && <ReportsPage />}
          {isOfficer && activeTab === 'manage-sdp'        && <ManageSDP onViewSDPDetails={(id) => navigateTo(`/sdp/${id}`)} />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <MainApp />
        </NotificationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
