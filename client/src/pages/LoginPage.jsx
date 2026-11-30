import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { api } from '../services/api';
import {
  GraduationCap, Mail, Lock, ArrowRight, Eye, EyeOff, KeyRound,
  ShieldCheck, UserCheck, X, Building2, Sparkles, CheckCircle2, Shield, Home
} from 'lucide-react';

export default function LoginPage({ initialRole = 'student', onNavigateRegister, onLoginSuccess, onNavigateHome }) {
  const { studentLogin, login } = useAuth();
  const { showToast } = useNotifications();

  // Safely extract and validate redirect destination to prevent open-redirect vulnerabilities
  const getSafeRedirect = () => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const redirect = searchParams.get('redirect');
      if (redirect && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.includes('\\')) {
        return redirect;
      }
    } catch (e) {}
    return null;
  };
  const safeRedirect = getSafeRedirect();

  // 'student' | 'admin'
  const [role, setRole] = useState(initialRole);

  React.useEffect(() => {
    if (initialRole) setRole(initialRole);
  }, [initialRole]);

  // Form states
  const [studentUsn, setStudentUsn] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [officerEmail, setOfficerEmail] = useState('');
  const [officerPassword, setOfficerPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Forgot password modal
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  // Student Sign In
  const handleStudentSubmit = async (e) => {
    if (e) e.preventDefault();
    const usnToUse = studentUsn.trim().toUpperCase();
    const pwdToUse = studentPassword;

    if (!usnToUse || !pwdToUse) {
      showToast('Missing Credentials', 'Please enter your registered USN or College Email and password.', 'error');
      return;
    }

    setLoading(true);
    const res = await studentLogin(usnToUse, pwdToUse);
    setLoading(false);

    if (res?.success) {
      showToast('Student Login Successful', res.message || `Welcome to Student Portal, ${usnToUse}`, 'success');
      if (onLoginSuccess) onLoginSuccess('student', safeRedirect);
    } else {
      showToast('Login Failed', res?.message || 'Invalid USN/Email or Password. Please try again.', 'error');
    }
  };

  // TPO / Admin Sign In
  const handleOfficerSubmit = async (e) => {
    if (e) e.preventDefault();
    const emailToUse = officerEmail.trim().toLowerCase();
    const pwdToUse = officerPassword;

    if (!emailToUse || !pwdToUse) {
      showToast('Missing Credentials', 'Please enter your Officer Email and password.', 'error');
      return;
    }

    setLoading(true);
    const res = await login(emailToUse, 'PLACEMENT_OFFICER', pwdToUse);
    setLoading(false);

    if (res?.success) {
      showToast('TPO Access Granted', res.message || 'Logged in to TPO Administration Console', 'success');
      if (onLoginSuccess) onLoginSuccess('officer', safeRedirect);
    } else {
      showToast('Access Denied', res?.message || 'Invalid Officer Email or Password.', 'error');
    }
  };


  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotInput.trim()) {
      showToast('Input Required', 'Please enter your registered USN or College Email.', 'error');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await api.forgotPassword(forgotInput);
      showToast('Password Recovery Request', res.message, 'info');
      setForgotModalOpen(false);
      setForgotInput('');
    } catch (err) {
      showToast('Error', err.message || 'Failed to process request.', 'error');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 font-sans" style={{ backgroundColor: '#F8FAFC' }}>
      
      {/* Top Navigation Control */}
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between pt-1 sm:pt-2 pb-2">
        <button
          type="button"
          onClick={() => {
            if (onNavigateHome) {
              onNavigateHome();
            } else {
              window.history.pushState({}, '', '/');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#1E3A5F] hover:bg-white border border-slate-300 transition-all bg-white/80 shadow-xs cursor-pointer group"
          title="Return to Main Portal Landing Page"
        >
          <Home className="w-4 h-4 text-[#1E3A5F] group-hover:scale-110 transition-transform" />
          <span>Home</span>
        </button>

        <span className="text-2xs sm:text-xs font-semibold text-slate-500">
          Basaveshwar Engineering College · Autonomous
        </span>
      </div>

      {/* Top Brand Banner */}
      <div className="max-w-4xl mx-auto w-full pt-1 sm:pt-2 text-center space-y-2">
        <div className="flex items-center justify-center gap-3">
          <img
            src="/bec_logo_emblem.png"
            alt="BEC Bagalkote Emblem"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-sm"
          />
          <div className="text-left">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[#0F172A] leading-tight">
              Basaveshwar Engineering College (Autonomous), Bagalkote
            </h1>
            <p className="text-xs font-semibold text-slate-500">
              Career Guidance & Placement Cell (CGPC) · ESTD 1963 · NAAC 'A' Grade (2024–2029)
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-4xl mx-auto w-full my-6 space-y-6">

        {/* PROMINENT DUAL PORTAL SWITCHER */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          
          {/* Option 1: Student Portal Selector */}
          <button
            type="button"
            onClick={() => setRole('student')}
            className={`p-4 rounded-xl border-2 text-left transition-all relative flex flex-col justify-between ${
              role === 'student'
                ? 'bg-white border-amber-500 shadow-md ring-4 ring-amber-500/10'
                : 'bg-slate-100/70 border-slate-200 hover:bg-white hover:border-slate-300 opacity-80'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${
                  role === 'student' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-200 text-slate-600'
                }`}>
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900">STUDENT PORTAL</span>
                    <span className="text-3xs uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                      Candidates
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    For BEC Students & Graduates (USN)
                  </p>
                </div>
              </div>
              {role === 'student' && (
                <span className="inline-flex items-center gap-1 text-2xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300">
                  <CheckCircle2 className="w-3 h-3 text-amber-600" /> Active
                </span>
              )}
            </div>
            <p className="text-2xs text-slate-500 mt-3 pt-2 border-t border-slate-100">
              Apply for placement drives, check policy slots, view selection rounds & eligibility.
            </p>
          </button>

          {/* Option 2: TPO / Officer Portal Selector */}
          <button
            type="button"
            onClick={() => setRole('admin')}
            className={`p-4 rounded-xl border-2 text-left transition-all relative flex flex-col justify-between ${
              role === 'admin'
                ? 'bg-white border-[#0F172A] shadow-md ring-4 ring-[#0F172A]/10'
                : 'bg-slate-100/70 border-slate-200 hover:bg-white hover:border-slate-300 opacity-80'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${
                  role === 'admin' ? 'bg-[#0F172A] text-amber-400 font-bold' : 'bg-slate-200 text-slate-600'
                }`}>
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900">TPO / OFFICER PORTAL</span>
                    <span className="text-3xs uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 border border-slate-300">
                      Officers
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    For Placement Officers & TPO Dean
                  </p>
                </div>
              </div>
              {role === 'admin' && (
                <span className="inline-flex items-center gap-1 text-2xs font-bold text-[#0F172A] bg-slate-100 px-2 py-0.5 rounded-full border border-slate-300">
                  <CheckCircle2 className="w-3 h-3 text-[#0F172A]" /> Active
                </span>
              )}
            </div>
            <p className="text-2xs text-slate-500 mt-3 pt-2 border-t border-slate-100">
              Post & edit placement drives, manage applicants, verify policy compliance, view reports.
            </p>
          </button>

        </div>

        {/* ACTIVE PORTAL FORM CARD */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          
          {/* Student Portal Interface */}
          {role === 'student' && (
            <div>
              {/* Card Banner Header */}
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-50 to-white px-6 py-4 border-b border-amber-200/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-xs">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Student Placement Portal Sign In</h2>
                    <p className="text-xs text-slate-600">Enter your University Seat Number (USN) and password</p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex text-2xs font-bold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full border border-amber-300">
                  Student Access
                </span>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {safeRedirect && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center gap-2.5 max-w-lg mx-auto">
                    <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <div>
                      <p className="font-bold">Student Sign-In Required</p>
                      <p className="text-[11px] text-blue-800">Please sign in with your USN to proceed directly with your training program registration.</p>
                    </div>
                  </div>
                )}
                <form onSubmit={handleStudentSubmit} className="space-y-4 max-w-lg mx-auto">
                  
                  {/* USN Input */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      University Seat Number (USN) *
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Enter registered USN or College Email"
                        value={studentUsn}
                        onChange={(e) => setStudentUsn(e.target.value.toUpperCase())}
                        className="input-field pl-9 text-xs font-mono font-bold tracking-wider uppercase"
                        required
                      />
                    </div>
                    <p className="text-3xs text-slate-400">Format: 2BA[YY][Dept][RollNo]</p>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">Password *</label>
                      <button
                        type="button"
                        onClick={() => setForgotModalOpen(true)}
                        className="text-2xs font-bold text-primary-700 hover:text-amber-700"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter password"
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                        className="input-field pl-9 pr-9 text-xs"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn w-full justify-center text-xs py-2.5 font-bold shadow-xs bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors"
                  >
                    {loading ? 'Authenticating Student…' : 'Sign In to Student Portal'}
                    {!loading && <ArrowRight className="w-4 h-4 ml-1.5" />}
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={onNavigateRegister}
                      className="text-xs font-semibold text-primary-700 hover:text-amber-700 underline underline-offset-2"
                    >
                      New Student? Verify USN & Register Profile →
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TPO / Officer Portal Interface */}
          {role === 'admin' && (
            <div>
              {/* Card Banner Header */}
              <div className="bg-gradient-to-r from-slate-900 to-[#1E3A5F] px-6 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Training & Placement Office (TPO) Sign In</h2>
                    <p className="text-xs text-slate-300">Authorized administrative access for placement officers & Dean</p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex text-2xs font-bold bg-amber-400/20 text-amber-300 px-2.5 py-1 rounded-full border border-amber-400/30">
                  Officer Access
                </span>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <form onSubmit={handleOfficerSubmit} className="space-y-4 max-w-lg mx-auto">
                  
                  {/* Institutional Email Input */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      Official Institutional Email *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                      <input
                        type="email"
                        placeholder="officer@bec.ac.in or tpo@bec.ac.in"
                        value={officerEmail}
                        onChange={(e) => setOfficerEmail(e.target.value.toLowerCase())}
                        className="input-field pl-9 text-xs"
                        required
                      />
                    </div>
                    <p className="text-3xs text-slate-400">Institutional Placement Cell login email</p>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">Administrative Password *</label>
                      <button
                        type="button"
                        onClick={() => setForgotModalOpen(true)}
                        className="text-2xs font-bold text-[#1E3A5F] hover:text-amber-700"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter password"
                        value={officerPassword}
                        onChange={(e) => setOfficerPassword(e.target.value)}
                        className="input-field pl-9 pr-9 text-xs"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn w-full justify-center text-xs py-2.5 font-bold shadow-xs bg-[#0F172A] hover:bg-[#1E3A5F] text-amber-400 border border-amber-400/20 transition-colors"
                  >
                    {loading ? 'Verifying Credentials…' : 'Sign In to TPO Console'}
                    {!loading && <ArrowRight className="w-4 h-4 ml-1.5 text-amber-400" />}
                  </button>
                </form>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* Institutional Footer Notice */}
      <div className="text-center text-2xs text-slate-500 space-y-1 pb-2">
        <p className="font-semibold">Basaveshwar Engineering College (Autonomous), Bagalkote · Karnataka - 587102</p>
        <p className="text-3xs text-slate-400">Affiliated to VTU Belagavi · Approved by AICTE · Accredited by NAAC with 'A' Grade</p>
      </div>

      {/* Password Recovery Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-[#1E3A5F]">Recover Account Password</h3>
              </div>
              <button onClick={() => setForgotModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Enter your registered College Email or USN below. A secure password recovery link will be sent to your registered address.
            </p>

            <form onSubmit={handleForgotPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">USN or College Email</label>
                <input
                  type="text"
                  placeholder="Enter registered USN or College Email"
                  value={forgotInput}
                  onChange={(e) => setForgotInput(e.target.value)}
                  className="input-field text-xs"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="btn bg-amber-500 hover:bg-amber-600 text-slate-950 btn-sm font-bold"
                >
                  {forgotLoading ? 'Processing…' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
