import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sprout,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Database,
  Cloud,
  UserCheck,
  ShieldCheck,
  Users
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card, Modal, InputField, Badge, ToastContainer } from '../components/common/UI';

export default function LoginPage() {
  const {
    login,
    requestPasswordReset,
    loading,
    t,
    firebaseActive,
    toasts,
    dismissToast
  } = useApp();

  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('sanchalika');
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both email/username and password.');
      return;
    }
    const res = await login(identifier, password, rememberMe);
    if (res.success) {
      navigate('/dashboard');
    } else {
      setError(res.error || 'Login failed. Please check your credentials.');
    }
  };

  const quickDemoLogin = async (username) => {
    setIdentifier(username);
    setPassword('Password@123');
    const res = await login(username, 'Password@123', true);
    if (res.success) {
      navigate('/dashboard');
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    await requestPasswordReset(resetEmail);
    setForgotOpen(false);
    setResetEmail('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#E8F5E9] via-[#F8FAFC] to-emerald-50 flex flex-col justify-center py-8 px-4">
      <div className="max-w-md w-full mx-auto">
        {/* Logo & App Name */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#198754] text-white shadow-md mb-3">
            <Sprout className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#14532D]">{t('appName')}</h1>
          <p className="text-sm text-slate-600 mt-1">{t('tagline')}</p>
          <div className="mt-2.5 flex justify-center">
            <Badge variant={firebaseActive ? 'green' : 'default'}>
              {firebaseActive ? (
                <span className="inline-flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5" /> {t('firebaseMode')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" /> {t('localMode')}
                </span>
              )}
            </Badge>
          </div>
        </div>

        {/* Login Card */}
        <Card className="p-6 sm:p-7 shadow-md">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">{t('login.welcome')}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t('login.subtitle')}</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {t('login.emailOrUsername')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="sanchalika or leader@mahilashakti.org"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198754]/30 focus:border-[#198754]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {t('login.password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#198754]/30 focus:border-[#198754]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#198754] focus:ring-[#198754]"
                />
                {t('login.rememberMe')}
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="font-medium text-[#198754] hover:underline"
              >
                {t('login.forgotPassword')}
              </button>
            </div>

            <Button type="submit" loading={loading} className="w-full py-2.5">
              {t('login.signIn')}
            </Button>
          </form>

          {/* Demo Quick Sign-in */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-600">
                {t('login.demoQuickLogin')}
              </span>
              <Badge variant="amber">DEMO DATA</Badge>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => quickDemoLogin('sanchalika')}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-emerald-200 bg-[#E8F5E9]/60 hover:bg-[#E8F5E9] text-left transition-colors"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                  <UserCheck className="w-4 h-4 text-[#198754]" />
                  Group Leader (Sanchalika)
                </span>
                <span className="text-[11px] text-slate-600">Full Access</span>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin('kavitha')}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Users className="w-4 h-4 text-[#198754]" />
                  SHG Member (Kavitha Gowda)
                </span>
                <span className="text-[11px] text-slate-500">Personal View</span>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin('supervisor')}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-[#198754]" />
                  NGO Supervisor
                </span>
                <span className="text-[11px] text-slate-500">Reports & Audit</span>
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReset} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter your registered email or username. When Firebase is connected, a reset email will be sent. In Local Storage mode, reset guidance will be shown.
          </p>
          <InputField
            label="Email or Username"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            placeholder="leader@mahilashakti.org"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setForgotOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Reset Instructions</Button>
          </div>
        </form>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
