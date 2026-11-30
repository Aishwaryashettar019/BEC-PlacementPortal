import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight, Home } from 'lucide-react';
import { api } from '../services/api';

export default function ResetPasswordPage({ onNavigateLogin, onNavigateHome }) {
  const [token] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('token') || '';
    }
    return '';
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Password setup token is missing. Please check the link from your email.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword(token, password);
      if (res && res.success) {
        setSuccess(true);
      } else {
        setErrorMsg(res?.message || 'Failed to update password. The link may have expired.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while updating your password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoToLogin = () => {
    if (onNavigateLogin) {
      onNavigateLogin();
    } else {
      window.history.pushState({}, '', '/login');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleGoHome = () => {
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      window.history.pushState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 font-sans" style={{ backgroundColor: '#F8FAFC' }}>
      {/* Top Header */}
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between pt-1 sm:pt-2 pb-2">
        <button
          type="button"
          onClick={handleGoHome}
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

      {/* Main Content Card */}
      <div className="max-w-md mx-auto w-full my-auto py-6">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6">
          {/* Logo & Heading */}
          <div className="text-center space-y-3">
            <img
              src="/bec_logo_emblem.png"
              alt="BEC Bagalkote Emblem"
              className="w-14 h-14 mx-auto object-contain drop-shadow-sm"
            />
            <div>
              <h2 className="text-xl font-black text-slate-900">
                Set Up Your Password
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Training &amp; Placement Cell · Account Setup
              </p>
            </div>
          </div>

          {!token && !success && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Missing Setup Token</span>
              </div>
              <p className="leading-relaxed">
                No authorization token was detected in the URL. Please verify you clicked the complete link provided in your email invitation.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleGoToLogin}
                  className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-colors"
                >
                  Go to Sign In
                </button>
              </div>
            </div>
          )}

          {success ? (
            <div className="text-center space-y-4 py-2 animate-fadeIn">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  Password Updated Successfully!
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your password has been configured. You can now sign in to your student dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoToLogin}
                className="w-full py-2.5 px-4 rounded-lg font-bold text-xs text-white flex items-center justify-center gap-2 shadow-md transition-all bg-[#1E3A5F] hover:bg-[#0F172A]"
              >
                <span>Proceed to Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : token ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 animate-fadeIn">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  New Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter new password (min. 6 characters)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-[#1E3A5F] focus:border-[#1E3A5F] outline-none transition-all pr-10"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-[#1E3A5F] focus:border-[#1E3A5F] outline-none transition-all"
                  required
                  minLength={6}
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg font-bold text-xs text-white flex items-center justify-center gap-2 shadow-md transition-all bg-[#1E3A5F] hover:bg-[#0F172A] disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? 'Saving Password…' : 'Set Account Password'}</span>
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={handleGoToLogin}
                  className="text-xs font-semibold text-slate-500 hover:text-[#1E3A5F] transition-colors"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-2xs text-slate-500 space-y-1 pb-2">
        <p className="font-semibold">Basaveshwar Engineering College (Autonomous), Bagalkote · Karnataka - 587102</p>
        <p className="text-3xs text-slate-400">Affiliated to VTU Belagavi · Approved by AICTE · Accredited by NAAC with 'A' Grade</p>
      </div>
    </div>
  );
}
