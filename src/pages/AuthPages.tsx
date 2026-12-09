import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName } from '../components/FormField';
import { PasswordInput } from '../components/PasswordInput';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { entryPath } from '../lib/onboarding';
import type { User, OnboardingState } from '../types';

export function LoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [interviewNotice, setInterviewNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const stateNotice = (location.state as { interviewNotice?: string } | null)?.interviewNotice;
    let storedNotice = '';
    try {
      storedNotice = window.sessionStorage.getItem('fh_interview_notice') || '';
      if (storedNotice) {
        window.sessionStorage.removeItem('fh_interview_notice');
      }
    } catch {
      storedNotice = '';
    }
    const notice = stateNotice || storedNotice;
    if (notice) {
      setInterviewNotice(notice);
    }
  }, [location.state]);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      const session = await setSession(res.token, res.user);
      navigate(entryPath(session?.user ?? res.user, session?.onboarding ?? null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetCode = async () => {
    setResetError('');
    setResetMessage('');
    if (!resetEmail.trim()) {
      setResetError('Enter your account email address first.');
      return;
    }
    setResetSending(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/request-password-reset', {
        method: 'POST',
        body: { email: resetEmail },
      });
      setResetMessage(res.message);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to send a reset code.');
    } finally {
      setResetSending(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetMessage('');
    if (!resetCode.trim()) {
      setResetError('Enter the 6-digit code we emailed you.');
      return;
    }
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: {
          email: resetEmail,
          code: resetCode,
          newPassword: resetNewPass,
          confirmPassword: resetConfirmPass,
        },
      });
      setResetMessage(res.message);
      setResetCode('');
      setResetNewPass('');
      setResetConfirmPass('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Password reset failed.');
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="p-8 border border-neutral-200 rounded-xl bg-white"
        >
          <h1 className="font-display text-2xl font-bold text-neutral-900">Log in to FreelanceHub</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Access your freelancer or client workspace, proposals, and verified assessments.
          </p>

          <AnimatePresence>
            {interviewNotice && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-5 p-3.5 text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg"
                role="alert"
              >
                {interviewNotice}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                role="alert"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleLogin} className="mt-6 space-y-5" noValidate>
            <FormField label="Email Address" htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className={inputClassName}
                autoComplete="email"
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <PasswordInput
                id="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
              />
            </FormField>

            <button
              type="submit"
              disabled={submitting}
              className="fh-btn w-full h-11 px-4 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Log In'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-neutral-600">
            <button
              type="button"
              onClick={() => setShowReset((v) => !v)}
              className="font-semibold text-purple-700 hover:underline transition-colors"
            >
              {showReset ? 'Hide Password Reset' : 'Forgot or Reset Password?'}
            </button>
            <Link to="/support" className="hover:text-neutral-900 transition-colors">
              Need help signing in?
            </Link>
          </div>

          <AnimatePresence>
            {showReset && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handlePasswordReset}
                className="overflow-hidden mt-6 pt-6 border-t border-neutral-200 space-y-4"
              >
                <h2 className="font-display text-base font-bold text-neutral-900">Reset Account Password</h2>
                {resetError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg fh-animate-fade-in">
                    {resetError}
                  </p>
                )}
                {resetMessage && (
                  <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg fh-animate-fade-in">
                    {resetMessage}
                  </p>
                )}
                <FormField label="Account Email Address" htmlFor="reset-email" required>
                  <input
                    id="reset-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your registered email address"
                    className={inputClassName}
                  />
                </FormField>
                <button
                  type="button"
                  onClick={handleSendResetCode}
                  disabled={resetSending}
                  className="fh-btn w-full h-10 px-4 text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 disabled:opacity-60"
                >
                  {resetSending ? 'Sending reset code...' : 'Email me a 6-digit reset code'}
                </button>
                <FormField
                  label="Reset Code"
                  htmlFor="reset-code"
                  required
                  hint="6-digit code from the email; expires in 15 minutes"
                >
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter the code from your email"
                    className={inputClassName}
                    autoComplete="one-time-code"
                  />
                </FormField>
                <FormField label="New Password" htmlFor="reset-new-password" required hint="Minimum 8 characters">
                  <PasswordInput
                    id="reset-new-password"
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="Enter a new password"
                    autoComplete="new-password"
                  />
                </FormField>
                <FormField label="Confirm New Password" htmlFor="reset-confirm-password" required>
                  <PasswordInput
                    id="reset-confirm-password"
                    value={resetConfirmPass}
                    onChange={(e) => setResetConfirmPass(e.target.value)}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                  />
                </FormField>
                <button
                  type="submit"
                  className="fh-btn w-full h-11 px-4 text-sm font-semibold text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-lg hover:bg-neutral-200"
                >
                  Update Password
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <p className="mt-6 text-center text-sm text-neutral-600">
            New to FreelanceHub?{' '}
            <Link to="/signup" className="font-semibold text-purple-700 hover:underline transition-colors">
              Create an account
            </Link>
          </p>
        </motion.div>
      </div>
    </PublicLayout>
  );
}

export function SignupPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState<'freelancer' | 'client' | ''>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) errs.fullName = 'Full Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Please enter a valid email address.';
    if (password.length < 8) errs.password = 'Password must be at least 8 characters long.';
    if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match.';
    if (accountType !== 'freelancer' && accountType !== 'client') {
      errs.accountType = 'Please select Freelancer or Client.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setNotice('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        token?: string;
        user?: User;
        onboarding?: OnboardingState | null;
        emailSent?: boolean;
        existingUnverified?: boolean;
        message?: string;
      }>('/api/auth/signup', {
        method: 'POST',
        body: { fullName, email, password, confirmPassword, accountType },
      });

      if (res.existingUnverified) {
        setNotice(
          res.message ??
            'This email is already registered but not verified. Check your inbox for a new code, or use "Forgot password".'
        );
        return;
      }
      if (!res.token || !res.user) {
        setServerError('Unable to create account. Please try again.');
        return;
      }

      const session = await setSession(res.token, res.user);
      navigate(
        entryPath(session?.user ?? res.user, session?.onboarding ?? null),
        res.emailSent === false ? { state: { emailSent: false } } : undefined
      );
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="p-8 border border-neutral-200 rounded-xl bg-white"
        >
          <h1 className="font-display text-2xl font-bold text-neutral-900">Create your FreelanceHub account</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Join as a Freelancer to verify your skills and win work, or as a Client to hire merit-tested talent.
          </p>

          <AnimatePresence>
            {serverError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                role="alert"
              >
                {serverError}
              </motion.div>
            )}
            {notice && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-5 p-3.5 text-sm text-purple-900 bg-purple-50 border border-purple-200 rounded-lg"
                role="status"
              >
                {notice}{' '}
                <Link
                  to="/login"
                  className="font-semibold text-purple-700 hover:underline transition-colors"
                >
                  Reset password
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <FormField label="Full Name" htmlFor="signup-name" required error={fieldErrors.fullName}>
              <input
                id="signup-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Email Address" htmlFor="signup-email" required error={fieldErrors.email}>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className={inputClassName}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="signup-password"
              required
              hint="Minimum 8 characters"
              error={fieldErrors.password}
            >
              <PasswordInput
                id="signup-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                autoComplete="new-password"
              />
            </FormField>

            <FormField
              label="Confirm Password"
              htmlFor="signup-confirm"
              required
              error={fieldErrors.confirmPassword}
            >
              <PasswordInput
                id="signup-confirm"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
              />
            </FormField>

            <FormField label="Account Type" htmlFor="signup-role" required error={fieldErrors.accountType}>
              <select
                id="signup-role"
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as 'freelancer' | 'client' | '')}
                className={selectClassName}
              >
                <option value="">Select Freelancer or Client</option>
                <option value="freelancer">Freelancer — Showcase skills & submit proposals</option>
                <option value="client">Client — Post projects & hire verified talent</option>
              </select>
            </FormField>

            <button
              type="submit"
              disabled={submitting}
              className="fh-btn w-full h-11 px-4 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-neutral-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-purple-700 hover:underline transition-colors">
              Log in
            </Link>
          </p>
        </motion.div>
      </div>
    </PublicLayout>
  );
}
