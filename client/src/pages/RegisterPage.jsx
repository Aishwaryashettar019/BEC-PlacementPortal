import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { GraduationCap, ArrowRight, Lock, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react';

const BEC_DEPARTMENTS = [
  'Information Science & Engineering',
  'Computer Science & Engineering',
  'Artificial Intelligence & Machine Learning',
  'Electronics & Communication Engineering',
  'Electrical & Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Biotechnology',
];

export default function RegisterPage({ onNavigateLogin, onRegisterSuccess }) {
  const { register } = useAuth();
  const { showToast } = useNotifications();

  const [formData, setFormData] = useState({
    name: '',
    usn: '',
    email: '',
    phone: '',
    department: 'Information Science & Engineering',
    cgpa: 8.0,
    password: '',
    confirmPassword: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const set = (k, v) => {
    setErrorMsg('');
    setFormData(prev => ({ ...prev, [k]: v }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (formData.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    const res = await register({
      fullName: formData.name,
      name: formData.name,
      usn: formData.usn,
      USN: formData.usn,
      email: formData.email,
      phone: formData.phone,
      department: formData.department,
      cgpa: formData.cgpa,
      password: formData.password
    });
    setLoading(false);

    if (res?.success) {
      showToast('Registration complete', 'Welcome to BEC Placement Portal', 'success');
      if (onRegisterSuccess) onRegisterSuccess();
    } else {
      setErrorMsg(res?.message || 'Registration failed. Please check your USN and credentials.');
      showToast('Registration failed', res?.message || 'Please try again', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-primary-800 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-md">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-ink">Student Registration</h1>
          <p className="text-sm text-ink-400 mt-1">Basaveshwar Engineering College, Bagalkote</p>
        </div>

        <div className="bg-white rounded-xl border border-surface-200 shadow-card p-6">
          
          {/* Info Banner */}
          <div className="mb-4 p-3 bg-primary-50 rounded-lg border border-primary-100 text-xs text-primary-900 flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-primary-600 mt-0.5 flex-shrink-0" />
            <span>
              Registration is reserved for authorized BEC students. Ensure your USN is pre-registered with the TPO Cell.
            </span>
          </div>

          {errorMsg && (
            <div
              className="mb-4 p-3 bg-danger-50 rounded-lg border border-danger-300 text-xs text-danger-800 flex items-start space-x-2.5"
              style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', color: '#991B1B' }}
            >
              <AlertCircle
                className="w-4 h-4 flex-shrink-0 mt-0.5"
                style={{ color: '#991B1B' }}
              />
              <span
                className="font-medium leading-relaxed"
                style={{ color: '#991B1B', opacity: 1 }}
              >
                {errorMsg}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Full Name <span className="text-danger-600">*</span></label>
                <input type="text" className="input-field" placeholder="Enter Full Name" value={formData.name}
                  onChange={e => set('name', e.target.value)} required />
              </div>
              <div>
                <label className="input-label">USN <span className="text-danger-600">*</span></label>
                <input type="text" className="input-field font-mono uppercase" placeholder="e.g. 2BA24IS001" value={formData.usn}
                  onChange={e => set('usn', e.target.value.toUpperCase())} required />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Email <span className="text-danger-600">*</span></label>
                <input type="email" className="input-field" placeholder="student@bec.ac.in" value={formData.email}
                  onChange={e => set('email', e.target.value)} required />
              </div>
              <div>
                <label className="input-label">Phone</label>
                <input type="text" className="input-field" placeholder="+91 98000 00000" value={formData.phone}
                  onChange={e => set('phone', e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Department <span className="text-danger-600">*</span></label>
                <select className="input-field" value={formData.department} onChange={e => set('department', e.target.value)}>
                  {BEC_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="input-label">CGPA <span className="text-danger-600">*</span></label>
                <input type="number" step="0.01" min="0" max="10" className="input-field"
                  value={formData.cgpa} onChange={e => set('cgpa', parseFloat(e.target.value) || 0)} required />
              </div>
            </div>

            {/* Password Fields */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Password <span className="text-danger-600">*</span></label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} className="input-field pr-8" placeholder="••••••••"
                    value={formData.password} onChange={e => set('password', e.target.value)} required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="input-label">Confirm Password <span className="text-danger-600">*</span></label>
                <input type={showPassword ? 'text' : 'password'} className="input-field" placeholder="••••••••"
                  value={formData.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} required />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary btn w-full justify-center mt-2">
              {loading ? 'Creating account…' : 'Complete Registration'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="text-center mt-4 pt-4 border-t border-surface-100">
            <button onClick={onNavigateLogin} className="text-xs text-primary-600 hover:text-primary-800 font-medium hover:underline">
              Already registered? Sign in
            </button>
          </div>
        </div>

        <p className="text-center text-2xs text-ink-400 mt-6">
          NAAC 'A' Grade · AICTE Approved · Affiliated to VTU Belagavi
        </p>
      </div>
    </div>
  );
}
