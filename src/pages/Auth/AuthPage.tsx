import React, { useState } from 'react';
import { useShop } from '../../context/ShopContext';
import {
  Mail,
  Lock,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  Crown,
  Sparkles,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';

// Hardcoded register parameters passed from frontend to backend controller
const REGISTER_CONFIG = {
  company_code: 'YJKT',
  location_code: 'PON001',
  user_status: 'Active',
  super_admin: 'No',
  role_id: 'Customer',
  created_by: 'Customer',
};

export const AuthPage: React.FC = () => {
  const { signIn, signUp, quickDemoLogin, navigate, routeParams, showToast } = useShop();

  const [mode, setMode] = useState<'signin' | 'signup' | 'otp'>(
    routeParams.mode === 'signup' ? 'signup' : 'signin'
  );
  const [showPassword, setShowPassword] = useState(false);

  // Sign In fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Sign Up fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [isSigningUp, setIsSigningUp] = useState(false);

  // OTP Login fields
  const [otpPhone, setOtpPhone] = useState('+91 98201 54321');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    setIsSigningIn(true);
    try {
      const res = await signIn(loginIdentifier, loginPassword);
      if (!res.success) {
        setErrorMsg(res.message);
        return;
      }

      if (res.user?.role === 'admin') {
        navigate('admin');
      } else {
        navigate(routeParams.redirect || 'home');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSigningUp(true);
    try {
      const res = await signUp({
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        company_code: REGISTER_CONFIG.company_code,
        location_code: REGISTER_CONFIG.location_code,
        user_status: REGISTER_CONFIG.user_status,
        super_admin: REGISTER_CONFIG.super_admin,
        role_id: REGISTER_CONFIG.role_id,
        created_by: REGISTER_CONFIG.created_by,
      });

      if (!res.success) {
        setErrorMsg(res.message);
        return;
      }

      const registeredEmail = regEmail.trim();
      setLoginIdentifier(registeredEmail);
      setLoginPassword('');
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setErrorMsg('');
      setMode('signin');
    } finally {
      setIsSigningUp(false);
    }
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpSent(true);
    showToast('OTP Sent (Demo)', 'Use verification code 1234 to sign in', 'info');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (otpCode !== '1234') {
      setErrorMsg('Invalid OTP. For demo verification please enter 1234.');
      return;
    }
    const res = await signIn(otpPhone);
    if (res.success) {
      navigate(routeParams.redirect || 'home');
    } else {
      setErrorMsg(res.message);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-3 sm:px-6 py-6 sm:py-12 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl sm:shadow-2xl overflow-hidden">
        {/* Right Auth Forms Panel (Shown first on mobile for immediate access) */}
        <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center min-w-0">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
                Y
              </div>
              <div>
                <span className="text-lg font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-none block">
                  YJK
                </span>
                <span className="text-[9px] uppercase tracking-widest text-indigo-600 dark:text-indigo-400 font-semibold">
                  Private Client Portal
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full">
              <Sparkles className="w-3 h-3" /> YJK10 Offer
            </span>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5 sm:mb-6 text-[11px] sm:text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg('');
              }}
              className={`py-2 sm:py-2.5 px-2 rounded-lg transition-all cursor-pointer truncate ${
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              className={`py-2 sm:py-2.5 px-2 rounded-lg transition-all cursor-pointer truncate ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="sm:hidden">Create Account</span>
              {/* <span className="hidden sm:inline">Create Account (New User)</span> */}
              <span className="hidden sm:inline">Create Account</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setErrorMsg('');
              }}
              className={`py-2 sm:py-2.5 px-2 rounded-lg transition-all cursor-pointer truncate ${
                mode === 'otp'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              OTP Login
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          {/* SIGN IN FORM (EMAIL LOGIN) */}
          {mode === 'signin' && (
            <form onSubmit={handleSignInSubmit} className="space-y-4 text-xs">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
                  Sign in to YJK
                </h2>
                <p className="text-slate-500 mt-0.5">
                  Enter your registered Email ID and Password.
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    disabled={isSigningIn}
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. abimanyu@gmail.com"
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'Reset Link Dispatched',
                        'Contact your administrator if you forgot your password.',
                        'info'
                      )
                    }
                    className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-semibold shrink-0"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    disabled={isSigningIn}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3 sm:py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isSigningIn ? 'Signing In...' : 'Sign In Securely'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-slate-500 pt-1">
                New to YJK?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
                >
                  Create a 1st-Time Account
                </button>
              </p>
            </form>
          )}

          {/* SIGN UP FORM (1st-Time User) */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-3.5 sm:space-y-4 text-xs">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
                  Create Your YJK Account
                </h2>
                <p className="text-slate-500 mt-0.5">
                  Register as a new shopper and unlock{' '}
                  <strong className="text-indigo-600">YJK10</strong> welcome privilege.
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    disabled={isSigningUp}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Priya Sundaram"
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      disabled={isSigningUp}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@domain.com"
                      className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      disabled={isSigningUp}
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Create Password (min. 6 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    disabled={isSigningUp}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Choose a secure password"
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSigningUp}
                className="w-full py-3 sm:py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isSigningUp ? 'Creating Account...' : 'Create Account & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* OTP SIGN IN FORM */}
          {mode === 'otp' && (
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4 text-xs">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
                  Passwordless Mobile OTP Login
                </h2>
                <p className="text-slate-500 mt-0.5">
                  Instant simulated SMS OTP verification for registered mobile numbers.
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Registered Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Enter 4-Digit Verification Code (Demo: 1234)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={4}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="1234"
                      className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-slate-900 dark:text-white font-mono tracking-widest text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 sm:py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
              >
                {otpSent ? 'Verify OTP & Sign In' : 'Send Verification OTP'}
              </button>
            </form>
          )}
        </div>

        {/* Left Brand Showcase & Demo Panel (Below form on mobile, left on desktop) */}
        <div className="order-2 lg:order-1 lg:col-span-5 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-5 sm:p-8 lg:p-10 flex flex-col justify-between relative overflow-hidden border-t lg:border-t-0 border-slate-800 min-w-0">
          <div className="relative z-10 space-y-4 sm:space-y-6">
            <div className="hidden lg:flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-md">
                Y
              </div>
              <div>
                <span className="text-2xl font-extrabold tracking-tight font-display">YJK</span>
                <span className="block text-[9px] uppercase tracking-widest text-indigo-300 -mt-1">
                  Private Client Portal
                </span>
              </div>
            </div>

            <div className="space-y-2 sm:space-y-3 lg:pt-4">
              <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-amber-400">
                <Sparkles className="w-3.5 h-3.5" /> Grand Shopping Privileges
              </span>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold font-display leading-tight">
                {mode === 'signup'
                  ? 'Begin Your First-Class Shopping Experience'
                  : 'Welcome Back to Your Curated Luxury Suite'}
              </h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sign in to sync your shopping bag, track real-time air shipments, manage saved addresses, or manage storefront operations as an Administrator.
              </p>
            </div>

            <div className="space-y-2 pt-1 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>First-time members receive 10% off via YJK10</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Real-time Airway Bill shipment & OTP tracking</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Unified Customer & Admin Role Authentication</span>
              </div>
            </div>
          </div>

          {/* Quick Demo Access Section */}
          {/* <div className="relative z-10 mt-6 lg:mt-8 pt-5 lg:pt-6 border-t border-white/10 space-y-2.5 sm:space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-300 block">
              Instant 1-Click Demo Sessions
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => quickDemoLogin('customer')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-left text-xs transition-all flex items-center justify-between gap-2 cursor-pointer min-w-0"
              >
                <div className="min-w-0">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">Existing VIP Customer</span>
                  </span>
                  <span className="text-[10px] text-slate-300 block truncate">
                    v.roy@imperial.in · Orders & Saved Addresses
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin('admin')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 border border-indigo-400/30 text-left text-xs transition-all flex items-center justify-between gap-2 cursor-pointer min-w-0"
              >
                <div className="min-w-0">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">Admin Executive Login</span>
                  </span>
                  <span className="text-[10px] text-indigo-100 block truncate">
                    admin@yjk.in · Full Admin Console
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-white shrink-0" />
              </button>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
};