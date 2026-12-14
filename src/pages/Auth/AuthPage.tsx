// AuthPage.tsx
import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { getStoreSettingsApi } from '../../services/storeSettingsService';
import {sendPhoneOtpApi,verifyPhoneOtpApi,forgotPasswordSendOtpApi,forgotPasswordVerifyOtpApi,forgotPasswordResetApi,} from '../../services/authService';
import { Mail, Lock, User, Phone, ArrowRight, KeyRound, Eye, EyeOff, X, Check } from 'lucide-react';

const REGISTER_DEFAULTS = {
  user_status: 'Active',
  super_admin: 'No',
  role_id: 'Customer',
  created_by: 'Customer',
};

export const AuthPage: React.FC = () => {
  const { signIn, signUp, navigate, routeParams, showToast, storeSettings } = useShop();

  const [mode, setMode] = useState<'signin' | 'signup' | 'otp'>(
    routeParams.mode === 'signup' ? 'signup' : 'signin'
  );
  const [showPassword, setShowPassword] = useState(false);

  // Dynamic brand name & logo (same as Header & Footer)
  const [brandName, setBrandName] = useState(storeSettings?.storeName || '');
  const [brandLogo, setBrandLogo] = useState<string>(
    (storeSettings as { companyLogo?: string })?.companyLogo || ''
  );

  useEffect(() => {
    let active = true;
    getStoreSettingsApi(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code)
      .then((data) => {
        if (!active || !data) return;
        if (data.storeName) setBrandName(data.storeName);
        if (data.companyLogo) setBrandLogo(data.companyLogo);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (storeSettings?.storeName) {
      setBrandName(storeSettings.storeName);
    }
    if ((storeSettings as { companyLogo?: string })?.companyLogo) {
      setBrandLogo((storeSettings as { companyLogo?: string }).companyLogo || '');
    }
  }, [storeSettings]);

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string })?.userCompanyCode ||
    (storeSettings as { companyCode?: string })?.companyCode ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string })?.userLocationCode ||
    (storeSettings as { locationCode?: string })?.locationCode ||
    INSERT_CONFIG.location_code;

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
  const [otpPhone, setOtpPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Forgot Password Modal State
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [fpStep, setFpStep] = useState<1 | 2 | 3>(1);
  const [fpEmail, setFpEmail] = useState('');
  const [fpOtp, setFpOtp] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpLoading, setFpLoading] = useState(false);

  const openForgotModal = () => {
    setFpEmail(loginIdentifier.trim());
    setFpOtp('');
    setFpNewPassword('');
    setFpConfirmPassword('');
    setFpError('');
    setFpStep(1);
    setIsForgotOpen(true);
  };

  const closeForgotModal = () => {
    setIsForgotOpen(false);
    setFpStep(1);
    setFpOtp('');
    setFpNewPassword('');
    setFpConfirmPassword('');
    setFpError('');
  };

  const handleFpSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    setFpLoading(true);
    try {
      const res = await forgotPasswordSendOtpApi({
        email_id: fpEmail.trim(),
        company_code: companyCode,
        store_name: displayBrand,
      });
      if (!res.success) {
        setFpError(res.message);
        return;
      }
      setFpStep(2);
      showToast('OTP Sent', res.message, 'info');
    } finally {
      setFpLoading(false);
    }
  };

  const handleFpVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    if (fpOtp.trim().length !== 4) {
      setFpError('Please enter the 4-digit verification code.');
      return;
    }
    setFpLoading(true);
    try {
      const res = await forgotPasswordVerifyOtpApi({
        email_id: fpEmail.trim(),
        enteredOtp: fpOtp.trim(),
      });
      if (!res.success) {
        setFpError(res.message);
        return;
      }
      setFpStep(3);
      showToast('Verified', 'OTP verified. Set your new password.', 'success');
    } finally {
      setFpLoading(false);
    }
  };

  const handleFpUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    if (fpNewPassword.length < 6) {
      setFpError('Password must be at least 6 characters.');
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setFpError('Passwords do not match.');
      return;
    }
    setFpLoading(true);
    try {
      const res = await forgotPasswordResetApi({
        email_id: fpEmail.trim(),
        user_password: fpNewPassword,
        company_code: companyCode,
      });
      if (!res.success) {
        setFpError(res.message);
        return;
      }
      showToast('Password Updated', 'You can now sign in with your new password.', 'success');
      setLoginIdentifier(fpEmail.trim());
      setLoginPassword('');
      closeForgotModal();
    } finally {
      setFpLoading(false);
    }
  };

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
        company_code: companyCode,
        location_code: locationCode,
        user_status: REGISTER_DEFAULTS.user_status,
        super_admin: REGISTER_DEFAULTS.super_admin,
        role_id: REGISTER_DEFAULTS.role_id,
        created_by: REGISTER_DEFAULTS.created_by,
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

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPhone = otpPhone.trim();
    if (!cleanPhone) {
      setErrorMsg('Please enter your registered mobile number.');
      return;
    }

    setIsSendingOtp(true);
    try {
      const res = await sendPhoneOtpApi({
        phone: cleanPhone,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        setErrorMsg(res.message || 'Unable to send WhatsApp OTP.');
        return;
      }

      setOtpSent(true);
      setOtpCode('');
      showToast(
        'WhatsApp OTP Sent',
        res.message || '4-digit verification code sent to your WhatsApp.',
        'info'
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPhone = otpPhone.trim();
    const cleanOtp = otpCode.trim();

    if (cleanOtp.length !== 4) {
      setErrorMsg('Please enter the 4-digit OTP sent to your WhatsApp.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const res = await verifyPhoneOtpApi({
        phone: cleanPhone,
        otp: cleanOtp,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success || !res.user) {
        setErrorMsg(res.message || 'Invalid or expired OTP.');
        return;
      }

      localStorage.setItem('yjk_auth_session', JSON.stringify(res.user));
      showToast(
        'Welcome Back!',
        `Signed in as ${res.user.name} (${
          res.user.role === 'admin' ? 'Admin Executive' : res.user.tier
        })`,
        'success'
      );

      if (res.user.role === 'admin') {
        navigate('admin');
      } else {
        navigate(routeParams.redirect || 'home');
      }
      window.location.reload();
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const displayBrand = brandName || 'Store';

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-3 sm:px-6 py-6 sm:py-12 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl sm:shadow-2xl overflow-hidden">
        {/* Right Auth Forms Panel */}
        <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center min-w-0">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden flex-col items-center justify-center mb-5 pb-4 border-b border-slate-100 dark:border-slate-800 text-center">
            {brandLogo ? (
              <img
                src={brandLogo}
                alt={displayBrand}
                className="w-12 h-12 rounded-xl object-contain bg-white p-1 shadow-sm mb-2"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-sm mb-2">
                {displayBrand.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-lg font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-none">
              {displayBrand}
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
              Create Account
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

          {/* SIGN IN FORM */}
          {mode === 'signin' && (
            <form onSubmit={handleSignInSubmit} className="space-y-4 text-xs">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
                  Sign In 
                  {/* to {displayBrand} */}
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
                    placeholder="Enter your email address"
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
                    onClick={openForgotModal}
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
                New to {displayBrand}?{' '}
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

          {/* SIGN UP FORM */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-3.5 sm:space-y-4 text-xs">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
                  Create Your Account
                  {/* {displayBrand} */}
                   
                </h2>
                <p className="text-slate-500 mt-0.5">
                  Register as a new shopper to get started.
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
                    placeholder="Enter your full name"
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
                  Instant WhatsApp OTP verification for registered mobile numbers.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Registered Mobile Number
                  </label>
                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                        setErrorMsg('');
                      }}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
                    >
                      Change Number
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    disabled={otpSent || isSendingOtp}
                    placeholder="+91 98765 43210"
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white disabled:opacity-60"
                  />
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Enter 4-Digit Verification Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={4}
                      disabled={isVerifyingOtp}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="1234"
                      className="w-full min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-slate-900 dark:text-white font-mono tracking-widest text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSendingOtp || isVerifyingOtp}
                className="w-full py-3 sm:py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
              >
                {otpSent
                  ? isVerifyingOtp
                    ? 'Verifying OTP...'
                    : 'Verify OTP & Sign In'
                  : isSendingOtp
                    ? 'Sending OTP...'
                    : 'Send Verification OTP'}
              </button>
            </form>
          )}
        </div>

        {/* Left Brand Panel: Centered Logo + Company Name Only */}
        <div className="hidden lg:flex order-2 lg:order-1 lg:col-span-5 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-10 flex-col items-center justify-center text-center relative overflow-hidden min-w-0">
          <div className="relative z-10 flex flex-col items-center justify-center gap-4">
            {brandLogo ? (
              <img
                src={brandLogo}
                alt={displayBrand}
                className="w-24 h-24 rounded-2xl object-contain bg-white p-2.5 shadow-xl"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-indigo-900 via-indigo-700 to-indigo-500 text-white flex items-center justify-center font-extrabold text-4xl shadow-xl">
                {displayBrand.charAt(0).toUpperCase()}
              </div>
            )}
            <h1 className="text-3xl font-extrabold tracking-tight font-display text-white">
              {displayBrand}
            </h1>
          </div>
        </div>
      </div>
      {isForgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display">
                  Reset Password
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Follow the 3 steps to recover your {displayBrand} account.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForgotModal}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Step Indicator */}
            <div className="flex items-center justify-between px-4">
              {[1, 2, 3].map((step, idx) => (
                <React.Fragment key={step}>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      fpStep > step
                        ? 'bg-emerald-600 text-white'
                        : fpStep === step
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-100 dark:ring-indigo-950/60'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {fpStep > step ? <Check className="w-4 h-4" /> : step}
                  </div>
                  {idx < 2 && (
                    <div
                      className={`flex-1 h-0.5 mx-2 ${
                        fpStep > step ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>

            {fpError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {fpError}
              </div>
            )}

            {/* Step 1: Email */}
            {fpStep === 1 && (
              <form onSubmit={handleFpSendOtp} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      disabled={fpLoading}
                      value={fpEmail}
                      onChange={(e) => setFpEmail(e.target.value)}
                      placeholder="name@domain.com"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={fpLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  {fpLoading ? 'Sending Code...' : 'Send Reset Code'}
                </button>
              </form>
            )}

            {/* Step 2: Verify OTP */}
            {fpStep === 2 && (
              <form onSubmit={handleFpVerifyOtp} className="space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-medium">
                  We sent a 4-digit code to <strong>{fpEmail}</strong>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Verification Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    disabled={fpLoading}
                    value={fpOtp}
                    onChange={(e) => setFpOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="0 0 0 0"
                    className="w-full text-center font-mono text-lg tracking-[0.5em] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={fpLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  {fpLoading ? 'Verifying...' : 'Verify Code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFpStep(1);
                    setFpOtp('');
                    setFpError('');
                  }}
                  className="w-full text-center text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                >
                  ← Back to Email
                </button>
              </form>
            )}

            {/* Step 3: New Password */}
            {fpStep === 3 && (
              <form onSubmit={handleFpUpdatePassword} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    New Password (min. 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    disabled={fpLoading}
                    value={fpNewPassword}
                    onChange={(e) => setFpNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    disabled={fpLoading}
                    value={fpConfirmPassword}
                    onChange={(e) => setFpConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={fpLoading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  {fpLoading ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};