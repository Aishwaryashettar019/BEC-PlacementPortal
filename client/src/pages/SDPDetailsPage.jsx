import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import {
  Calendar,
  Clock,
  MapPin,
  Building,
  UserCheck,
  Users,
  Target,
  CheckCircle2,
  ExternalLink,
  ArrowLeft,
  GraduationCap,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Maximize2,
  FileText,
  LogIn,
  Check,
  ShieldCheck,
  HelpCircle,
  Award
} from 'lucide-react';

export default function SDPDetailsPage({
  sdpId,
  onNavigateHome,
  onNavigateBack,
  onNavigateLogin,
  autoAction = null
}) {
  const { user, isStudent, isOfficer } = useAuth();
  const { showToast } = useNotifications();

  const [sdp, setSdp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [showFullPoster, setShowFullPoster] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Normalize poster URL safely
  const formatPosterUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
      return trimmed;
    }
    return trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  };

  const localFallback = '/uploads/sdp/poster_nextjs_fullstack.jpg';
  const onlineFallback = 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&q=80';

  // Safe registration URL check
  const rawRegistrationUrl = sdp?.registrationUrl ? sdp.registrationUrl.trim() : '';
  const isDummyBecLink = rawRegistrationUrl.includes('forms.gle/bec-');
  const hasValidExternalUrl = /^https?:\/\/.+/i.test(rawRegistrationUrl) && !isDummyBecLink;

  const loadSDP = async () => {
    if (!sdpId) {
      setError('No program ID specified.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.getSDPById(sdpId);
      const sdpData = res?.sdp || res?.data || (res?._id || res?.title ? res : null);
      if (sdpData) {
        setSdp(sdpData);
        setIsRegistered(Boolean(sdpData.isRegistered));
      } else {
        setError(res?.message || 'Skill Development Program not found.');
      }
    } catch (err) {
      console.error('Failed to load SDP:', err);
      setError(err.message || 'Unable to load program details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSDP();
  }, [sdpId]);

  // Handle autoAction after redirect from login
  useEffect(() => {
    if (autoAction === 'register' && isStudent && sdp && !isRegistered && sdp.status !== 'Completed') {
      // Auto-trigger registration only for internal portal flow (never auto-redirect window externally)
      if (!hasValidExternalUrl || isDummyBecLink) {
        handleRegister();
      }
    }
  }, [autoAction, isStudent, sdp, hasValidExternalUrl, isDummyBecLink]);

  // Format dates cleanly
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Handle Registration
  const handleRegister = async () => {
    if (!user) {
      // Must sign in as student
      if (onNavigateLogin) {
        onNavigateLogin(`/sdp/${sdpId}?action=register`);
      }
      return;
    }

    if (!isStudent && !isOfficer) {
      showToast('Student Access Only', 'Only registered students can participate in SDP training registrations.', 'error');
      return;
    }

    // If dummy or invalid link was stored, display clear guidance
    if (isDummyBecLink) {
      showToast('Registration Notice', 'Registration link is currently unavailable. Please contact the Placement Cell.', 'info');
      return;
    }

    // If a valid external URL is configured, open it safely in new tab
    if (hasValidExternalUrl) {
      try {
        window.open(rawRegistrationUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        showToast('Registration Link', 'Please allow pop-ups to open the official registration form in a new tab.', 'info');
      }
      return;
    }

    // Portal built-in registration workflow
    setRegistering(true);
    try {
      const res = await api.registerForSDP(sdpId);
      if (res.success) {
        setIsRegistered(true);
        showToast('Registration Confirmed', res.message || 'You are successfully registered for this program!', 'success');
        if (sdp) {
          setSdp({
            ...sdp,
            isRegistered: true,
            registrationCount: (sdp.registrationCount || 0) + 1
          });
        }
      } else {
        showToast('Registration Notice', res.message || 'Could not complete registration.', 'error');
      }
    } catch (err) {
      showToast('Registration Error', err.message || 'Failed to complete registration.', 'error');
    } finally {
      setRegistering(false);
    }
  };

  // Handle Cancel Registration
  const handleCancelRegistration = async () => {
    if (!confirm('Are you sure you want to cancel your registration for this program?')) return;
    setRegistering(true);
    try {
      const res = await api.cancelSDPRegistration(sdpId);
      if (res.success) {
        setIsRegistered(false);
        showToast('Registration Cancelled', res.message || 'Your registration has been cancelled.', 'info');
        if (sdp) {
          setSdp({
            ...sdp,
            isRegistered: false,
            registrationCount: Math.max(0, (sdp.registrationCount || 1) - 1)
          });
        }
      }
    } catch (err) {
      showToast('Error', err.message || 'Failed to cancel registration.', 'error');
    } finally {
      setRegistering(false);
    }
  };

  // Status computation
  const status = sdp?.status || 'Upcoming';
  const isCompleted = status === 'Completed';
  const isOngoing = status === 'Ongoing';

  const posterSrc = imgError
    ? localFallback
    : (formatPosterUrl(sdp?.posterUrl) || localFallback);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between">
      {/* ── Institutional Header ── */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={onNavigateHome}
            title="Return to Portal Home"
          >
            <img
              src="/bec_logo_emblem.png"
              alt="BEC Logo"
              className="w-10 h-10 object-contain group-hover:scale-105 transition-transform"
            />
            <div>
              <h1 className="text-sm font-black text-[#1E3A5F] tracking-tight leading-snug">
                Basaveshwar Engineering College, Bagalkote
              </h1>
              <p className="text-[10px] font-semibold text-slate-500 leading-tight">
                Placement & Training Cell · Skill Development Programs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onNavigateBack || onNavigateHome}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#1E3A5F] hover:bg-slate-100 transition-colors flex items-center gap-1.5 border border-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Back to SDP Trainings</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Content Area ── */}
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6 flex-1 w-full animate-fadeIn">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <button
            onClick={onNavigateHome}
            className="hover:text-[#1E3A5F] hover:underline cursor-pointer"
          >
            Home
          </button>
          <span>/</span>
          <button
            onClick={onNavigateBack || onNavigateHome}
            className="hover:text-[#1E3A5F] hover:underline cursor-pointer"
          >
            SDP Trainings
          </button>
          <span>/</span>
          <span className="text-slate-800 font-bold truncate max-w-xs sm:max-w-md">
            {sdp?.title || 'Program Details'}
          </span>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="card p-8 sm:p-12 space-y-6 bg-white rounded-2xl border border-slate-200 text-center animate-pulse">
            <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin text-[#1E3A5F]" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <div className="h-6 bg-slate-200 rounded-md w-3/4 mx-auto" />
              <div className="h-4 bg-slate-100 rounded-md w-1/2 mx-auto" />
            </div>
            <p className="text-xs text-slate-500 font-medium">Loading program information from college database...</p>
          </div>
        )}

        {/* Error / Not Found State */}
        {!loading && (error || !sdp) && (
          <div className="card p-10 sm:p-14 text-center space-y-5 bg-white rounded-2xl border border-red-200 max-w-2xl mx-auto">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-50 flex items-center justify-center text-red-500">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">Program Details Unavailable</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {error || 'The requested Skill Development Program could not be found or may have been unpublished.'}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={loadSDP}
                className="btn btn-secondary btn-sm flex items-center gap-1.5 text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
              <button
                onClick={onNavigateBack || onNavigateHome}
                className="btn btn-primary btn-sm flex items-center gap-1.5 text-xs font-bold"
                style={{ backgroundColor: '#1E3A5F' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to SDP Trainings</span>
              </button>
            </div>
          </div>
        )}

        {/* Loaded SDP Details View */}
        {!loading && sdp && (
          <div className="space-y-6">
            {/* Top Status & Department Header Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700">
                <Building className="w-4 h-4 text-[#1E3A5F] flex-shrink-0" />
                <span>{sdp.organizingDepartment || 'Department of Information Science and Engineering'}</span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                    isOngoing
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                      : isCompleted
                      ? 'bg-slate-100 text-slate-700 border border-slate-300'
                      : 'bg-blue-50 text-blue-700 border border-blue-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isOngoing ? 'bg-emerald-500 animate-ping' : isCompleted ? 'bg-slate-500' : 'bg-blue-500'
                    }`}
                  />
                  <span>{status}</span>
                </span>

                {isRegistered && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Registered</span>
                  </span>
                )}
              </div>
            </div>

            {/* Main Details Grid: Left (Poster & Actions) + Right (Key Info) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Full Poster & Registration Action Box */}
              <div className="lg:col-span-5 space-y-5">
                {/* Poster Display */}
                <div
                  className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-md group cursor-pointer"
                  onClick={() => setShowFullPoster(true)}
                  title="Click to expand full poster in lightbox"
                >
                  <img
                    src={posterSrc}
                    alt={sdp.title}
                    onError={() => setImgError(true)}
                    className="w-full h-auto object-cover max-h-[460px] mx-auto group-hover:scale-102 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-xs gap-2 backdrop-blur-xs">
                    <Maximize2 className="w-4 h-4" />
                    <span>Expand Full Poster</span>
                  </div>
                </div>

                {/* ── Registration Call-to-Action Card ── */}
                <div className="card p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-[#1E3A5F]" />
                      <span>Registration Status</span>
                    </h4>
                    {sdp.registrationCount !== undefined && sdp.registrationCount > 0 && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {sdp.registrationCount} {sdp.registrationCount === 1 ? 'student' : 'students'} registered
                      </span>
                    )}
                  </div>

                  {/* Case 1: Program Completed */}
                  {isCompleted ? (
                    <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-center space-y-1">
                      <p className="text-xs font-bold text-slate-700">Registration Closed</p>
                      <p className="text-[11px] text-slate-500">
                        This Student Development Programme has successfully concluded.
                      </p>
                    </div>
                  ) : !user ? (
                    /* Case 2: Visitor Not Logged In */
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <LogIn className="w-4 h-4 text-amber-700" />
                          <span>Student Login Required</span>
                        </p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          Please sign in with your college USN to access the registration process for this training program.
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          if (onNavigateLogin) {
                            onNavigateLogin(`/sdp/${sdpId}?action=register`);
                          }
                        }}
                        className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-all cursor-pointer"
                        style={{ backgroundColor: '#1E3A5F' }}
                      >
                        <LogIn className="w-4 h-4 text-amber-300" />
                        <span>Sign In with USN to Register</span>
                      </button>
                    </div>
                  ) : isRegistered ? (
                    /* Case 3: Logged-in Student Already Registered */
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
                        <p className="font-bold flex items-center gap-1.5 text-emerald-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Registration Confirmed</span>
                        </p>
                        <p className="text-[11px] text-emerald-700 leading-relaxed">
                          You are successfully registered for this SDP. Detailed session instructions will be communicated to your department.
                        </p>
                      </div>

                      <button
                        onClick={handleCancelRegistration}
                        disabled={registering}
                        className="w-full py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 transition-colors"
                      >
                        {registering ? 'Processing...' : 'Cancel My Registration'}
                      </button>
                    </div>
                  ) : isDummyBecLink ? (
                    /* Case 4a: Placeholder / Invalid Link Notice */
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                        <p className="font-bold flex items-center gap-1.5 text-amber-800">
                          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                          <span>Registration Link Notice</span>
                        </p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          Registration link is currently unavailable. Please contact the Placement Cell.
                        </p>
                      </div>
                    </div>
                  ) : hasValidExternalUrl ? (
                    /* Case 4b: Logged-in Student with Configured Real External Form */
                    <div className="space-y-3">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Registration for this workshop is administered via the official registration form:
                      </p>
                      <button
                        onClick={handleRegister}
                        className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-all cursor-pointer"
                        style={{ backgroundColor: '#1E3A5F' }}
                      >
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Open Official Registration Form</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    /* Case 5: Logged-in Student with Internal Portal Registration */
                    <div className="space-y-3">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Seats are available for eligible engineering students. Click below to confirm your attendance:
                      </p>
                      <button
                        onClick={handleRegister}
                        disabled={registering}
                        className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-all cursor-pointer"
                        style={{ backgroundColor: '#1E3A5F' }}
                      >
                        {registering ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                            <span>Confirming Registration...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 text-amber-300" />
                            <span>Register for this Program</span>
                            <Check className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Full Details & Curriculum */}
              <div className="lg:col-span-7 space-y-6">
                {/* Title & Short Description */}
                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-black text-[#1E3A5F] tracking-tight leading-snug">
                    {sdp.title}
                  </h2>
                  {sdp.shortDescription && (
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      {sdp.shortDescription}
                    </p>
                  )}
                </div>

                {/* Schedule, Timing, and Venue Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#1E3A5F]" /> Program Dates
                    </span>
                    <p className="text-xs font-bold text-slate-900 mt-1">
                      {formatDate(sdp.startDate)}
                    </p>
                    {sdp.endDate && formatDate(sdp.startDate) !== formatDate(sdp.endDate) && (
                      <p className="text-xs font-semibold text-slate-700">
                        to {formatDate(sdp.endDate)}
                      </p>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#1E3A5F]" /> Timings & Duration
                    </span>
                    <p className="text-xs font-bold text-slate-900 mt-1">
                      {sdp.startTime || '09:30 AM'} – {sdp.endTime || '05:30 PM'}
                    </p>
                    <p className="text-[11px] text-slate-500">Daily Intensive Hands-on Sessions</p>
                  </div>

                  <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-red-500" /> Venue & Campus Location
                    </span>
                    <p className="text-xs font-bold text-slate-900 mt-1">
                      {sdp.venue || 'Auditorium Hall 1, BEC Bagalkote'}
                    </p>
                  </div>
                </div>

                {/* Resource Person, Coordinator & Audience Cards */}
                <div className="p-5 rounded-2xl border border-indigo-100 bg-indigo-50/50 space-y-4">
                  {sdp.resourcePerson && (
                    <div>
                      <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" /> Resource Person / Expert Trainer
                      </span>
                      <p className="text-sm font-bold text-slate-900 mt-1">{sdp.resourcePerson}</p>
                    </div>
                  )}

                  {sdp.coordinator && (
                    <div className="pt-3 border-t border-indigo-100">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-600" /> Program Coordinators & Leadership
                      </span>
                      <p className="text-xs font-medium text-slate-800 mt-1">{sdp.coordinator}</p>
                    </div>
                  )}

                  {sdp.targetAudience && (
                    <div className="pt-3 border-t border-indigo-100">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-emerald-600" /> Target Audience & Eligibility
                      </span>
                      <p className="text-xs font-medium text-slate-800 mt-1">{sdp.targetAudience}</p>
                    </div>
                  )}
                </div>

                {/* Full Description */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#1E3A5F]" />
                    <span>Program Overview</span>
                  </h4>
                  <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-white p-5 rounded-2xl border border-slate-200">
                    {sdp.description}
                  </div>
                </div>

                {/* Topics & Learning Objectives */}
                {sdp.objectives && sdp.objectives.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#1E3A5F]" />
                      <span>Key Topics & Objectives</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {sdp.objectives.map((obj, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-start gap-2.5 text-xs text-slate-800 shadow-2xs"
                        >
                          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
                          <span>{obj}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Highlights (if any) */}
                {sdp.highlights && sdp.highlights.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>Event Highlights & Outcomes</span>
                    </h4>
                    <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                      {sdp.highlights.map((hl, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-amber-950">
                          <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 mt-0.5" />
                          <span>{hl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Media Attachments */}
                {sdp.additionalMedia && sdp.additionalMedia.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#1E3A5F]" />
                      <span>Attachments & Documents</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {sdp.additionalMedia.map((m, idx) => (
                        <a
                          key={idx}
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3 rounded-xl border border-slate-200 bg-white hover:border-[#1E3A5F] transition-all flex items-center gap-2.5 text-xs font-semibold text-slate-700 truncate"
                        >
                          <FileText className="w-4 h-4 text-[#1E3A5F] flex-shrink-0" />
                          <span className="truncate">{m.title || `Document Attachment ${idx + 1}`}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 ml-auto flex-shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── Institutional Footer ── */}
      <footer className="bg-[#0F172A] text-slate-400 text-xs py-8 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/bec_logo_emblem.png"
              alt="BEC Emblem"
              className="w-8 h-8 object-contain opacity-80"
            />
            <div>
              <p className="text-white font-bold text-xs">Basaveshwar Engineering College, Bagalkote</p>
              <p className="text-slate-400 text-[11px]">Training & Placement Office · Autonomous Institution</p>
            </div>
          </div>
          <div className="text-center sm:text-right">
            <p className="text-slate-400 text-[11px]">
              NAAC 'A' Grade · Affiliated to VTU Belagavi · ESTD 1963
            </p>
            <p className="text-slate-500 text-[10px] mt-0.5">
              © {new Date().getFullYear()} BEC Placement Portal. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Full-Size Poster Lightbox Modal */}
      {showFullPoster && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowFullPoster(false)}
        >
          <div className="relative max-w-5xl max-h-[92vh] flex flex-col items-center">
            <button
              onClick={() => setShowFullPoster(false)}
              className="absolute -top-10 right-0 text-white hover:text-slate-200 text-sm font-bold px-3 py-1 rounded bg-white/20 backdrop-blur-md cursor-pointer"
            >
              Close ✕
            </button>
            <img
              src={posterSrc}
              alt={sdp?.title}
              className="max-h-[85vh] max-w-full rounded-xl shadow-2xl object-contain border border-white/20"
              onClick={(e) => e.stopPropagation()}
            />
            <p className="text-white text-xs font-semibold mt-2.5 text-center drop-shadow-md">
              {sdp?.title} · Basaveshwar Engineering College
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
