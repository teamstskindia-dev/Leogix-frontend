'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import { useFeatures } from '@/hooks/useFeatures';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'login' | 'register';
  theme: 'light' | 'dark';
}

// ChatGPT-style email-first flow:
//   1. "Log in or sign up"  -> user types email -> Continue
//   2a. Account exists      -> "Enter your password"
//   2b. New email           -> "Create your account" (name + password)
//   2c. Google-only account -> "Continue with Google"
// "Continue with Google" is also offered on the first step.
//   Forgot password: "password" step -> "forgot" (confirm email) -> "forgot-sent"
//   Sign-up: "create" (name + password) -> "verify-code" (6-digit code from email) -> account created
type Step = 'email' | 'password' | 'create' | 'verify-code' | 'google' | 'forgot' | 'forgot-sent';
const RESEND_COOLDOWN_S = 30;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const inputClass =
  'w-full px-4 py-3 bg-white dark:bg-zinc-900/80 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all text-zinc-900 dark:text-zinc-100 placeholder-zinc-400';

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialTab = 'login', theme }) => {
  const { user, login, register, verifySignup, resendSignupCode, checkEmail, loginWithGoogle, forgotPassword } = useAuth();
  const [step, setStep] = useState<Step>('email');
  // Until email delivery is set up on the server, only Google sign-in is offered
  const emailAuth = useFeatures().emailAuth === true;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [code, setCode] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  // Countdown for "Resend code"
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // The parent mounts this modal only while it is open, so form state starts fresh every time.

  // Move focus to the first field of each step
  useEffect(() => {
    if (step === 'password') passwordRef.current?.focus();
    if (step === 'create') nameRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || user) return null;

  const goToEmailStep = () => {
    setStep('email');
    setPassword('');
    setErrorMsg('');
  };

  const handleEmailContinue = async () => {
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setEmail(normalized);
    const res = await checkEmail(normalized);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setErrorMsg('');
    if (!res.exists) setStep('create');
    else if (res.methods?.length === 1 && res.methods[0] === 'google') setStep('google');
    else setStep('password');
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const res = await loginWithGoogle(credential);
      if (!res.success) setErrorMsg(res.error || 'Google sign-in failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async () => {
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    const res = await login(email, password);
    if (!res.success) setErrorMsg(res.error || 'Incorrect email or password');
  };

  const handleRegister = async () => {
    if (!name.trim()) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setErrorMsg(`Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    const res = await register(email, password, name.trim());
    if (!res.success) {
      // Someone registered this email in the meantime: switch to the login step
      if (res.error?.toLowerCase().includes('already exists')) {
        setStep('password');
        setPassword('');
      }
      setErrorMsg(res.error || 'Could not create your account');
      return;
    }
    // Code sent: the account is only created once the user proves they own this inbox
    setCode('');
    setInfoMsg('');
    setResendIn(RESEND_COOLDOWN_S);
    setStep('verify-code');
    setTimeout(() => codeRef.current?.focus(), 50);
  };

  const handleVerifyCode = async () => {
    const digits = code.replace(/\D/g, '');
    if (digits.length !== 6) {
      setErrorMsg('Enter the 6-digit code from your email.');
      return;
    }
    const res = await verifySignup(email, digits);
    if (!res.success) {
      setErrorMsg(res.error || 'That code is incorrect.');
      // Too many attempts / expired: the sign-up was cancelled, go back to set the password again
      if (res.error?.toLowerCase().includes('start signing up again')) {
        setStep('create');
        setPassword('');
      }
    }
  };

  const handleResendCode = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const res = await resendSignupCode(email);
    if (res.success) {
      setInfoMsg(`A new code was sent to ${email}.`);
      setResendIn(RESEND_COOLDOWN_S);
      setCode('');
    } else {
      setErrorMsg(res.error || 'Could not resend the code');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      if (step === 'email') await handleEmailContinue();
      else if (step === 'password') await handleLogin();
      else if (step === 'create') await handleRegister();
      else if (step === 'verify-code') await handleVerifyCode();
      else if (step === 'forgot') {
        const res = await forgotPassword(email);
        if (res.success) setStep('forgot-sent');
        else setErrorMsg(res.error || 'Could not send the reset email');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const heading = {
    email: initialTab === 'register' ? 'Create your account' : 'Log in or sign up',
    password: 'Enter your password',
    create: 'Create your account',
    google: 'Continue with Google',
    forgot: 'Reset your password',
    'forgot-sent': 'Check your inbox',
    'verify-code': 'Check your email',
  }[step];

  const subheading = {
    email: 'Save your chat history and pick up conversations on any device.',
    password: 'Welcome back to Ask Leo.',
    create: 'Set a name and password to finish signing up.',
    google: 'This account signs in with Google.',
    forgot: "We'll email you a link to choose a new password.",
    'forgot-sent': `If an account exists for ${email}, a reset link is on its way. It expires in 30 minutes.`,
    'verify-code': `We sent a 6-digit code to ${email}. Enter it to finish creating your account.`,
  }[step];

  const passwordField = (autoComplete: 'current-password' | 'new-password') => (
    <div className="relative">
      <input
        ref={passwordRef}
        type={showPassword ? 'text' : 'password'}
        name="password"
        autoComplete={autoComplete}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        aria-label="Password"
        maxLength={72}
        className={`${inputClass} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShowPassword(!showPassword)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
        aria-label={showPassword ? 'Hide password' : 'Show password'}
      >
        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative w-full max-w-sm bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden px-6 pt-8 pb-6 text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {step !== 'email' && (
          <button
            type="button"
            onClick={goToEmailStep}
            className="absolute top-4 left-4 p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-2 flex items-center justify-center shadow-xs mb-4">
            <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
          </div>
          <h2 id="auth-modal-title" className="text-2xl font-semibold tracking-tight">
            {heading}
          </h2>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{subheading}</p>
        </div>

        {(step === 'email' || step === 'google') && (
          <div className="mb-3">
            <GoogleSignInButton onCredential={handleGoogleCredential} theme={theme} disabled={isSubmitting} />
          </div>
        )}
        {step === 'email' && emailAuth && (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.NODE_ENV !== 'production') && (
          <div className="flex items-center gap-3 my-4 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            or
            <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          </div>
        )}

        {(step !== 'email' || emailAuth) && (
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          {step === 'email' ? (
            <input
              type="email"
              name="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address"
              maxLength={254}
              className={inputClass}
            />
          ) : (
            // Read-only email with an Edit link, like ChatGPT's second step
            <div className="flex items-center justify-between px-4 py-3 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 text-sm">
              <span className="truncate text-zinc-700 dark:text-zinc-300">{email}</span>
              <button
                type="button"
                onClick={goToEmailStep}
                className="ml-3 shrink-0 text-orange-600 dark:text-orange-400 font-medium hover:underline"
              >
                Edit
              </button>
              {/* Lets password managers pair the saved password with the email */}
              <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
            </div>
          )}

          {step === 'create' && (
            <input
              ref={nameRef}
              type="text"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              aria-label="Your name"
              maxLength={100}
              className={inputClass}
            />
          )}

          {step === 'password' && (
            <>
              {passwordField('current-password')}
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('forgot');
                  }}
                  className="text-xs text-orange-600 dark:text-orange-400 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            </>
          )}
          {step === 'verify-code' && (
            <>
              <input
                ref={codeRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                aria-label="6-digit verification code"
                className={`${inputClass} text-center text-2xl tracking-[0.5em] font-mono`}
              />
              <div className="flex justify-between items-center px-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span>The code expires in 10 minutes.</span>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendIn > 0 || isSubmitting}
                  className="text-orange-600 dark:text-orange-400 hover:underline disabled:text-zinc-400 disabled:no-underline"
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                </button>
              </div>
              {infoMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400 px-1">{infoMsg}</p>}
            </>
          )}
          {step === 'create' && (
            <>
              {passwordField('new-password')}
              <p className="text-xs text-zinc-500 dark:text-zinc-400 px-1">
                Use at least {MIN_PASSWORD} characters.
              </p>
            </>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium"
            >
              {errorMsg}
            </div>
          )}

          {step !== 'google' && step !== 'forgot-sent' && (
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 font-medium text-sm rounded-xl active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {isSubmitting ? 'Please wait…' : step === 'forgot' ? 'Send reset link' : 'Continue'}
          </button>
          )}
        </form>
        )}

        {step === 'create' && (
          <p className="mt-4 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            By continuing, you agree to the Ask Leo{' '}
            <a href="/terms" target="_blank" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Terms
            </a>{' '}
            and{' '}
            <a href="/privacy" target="_blank" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Privacy Policy
            </a>
            .
          </p>
        )}

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-zinc-500 dark:text-zinc-400 underline underline-offset-4 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Stay logged out
          </button>
        </div>
      </div>
    </div>
  );
};
