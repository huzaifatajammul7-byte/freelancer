import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { MailCheck, ShieldAlert } from 'lucide-react';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName } from '../components/FormField';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { entryPath } from '../lib/onboarding';
import {
  readVerificationPreviewToken,
  writeVerificationPreviewToken,
} from '../lib/verification';
import type { OnboardingState } from '../types';

export function VerifyEmailPage() {
  const { user, token, onboarding, refreshMe, logout } = useAuth();
  const navigate = useNavigate();

  const [code, setCode] = useState(() => readVerificationPreviewToken() ?? '');
  const [previewCode, setPreviewCode] = useState<string | null>(() =>
    readVerificationPreviewToken()
  );
  const [notice, setNotice] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (user?.emailVerified) {
      navigate(entryPath(user, onboarding), { replace: true });
    }
  }, [user, onboarding, navigate]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setNotice('');
    if (!code.trim()) {
      setError('Enter the verification code issued for your email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        user: { emailVerified: boolean };
        onboarding?: OnboardingState | null;
        message: string;
      }>('/api/auth/verify-email', {
        method: 'POST',
        token,
        body: { token: code.trim() },
      });
      writeVerificationPreviewToken(null);
      setPreviewCode(null);
      const refreshed = await refreshMe();
      navigate(entryPath(refreshed?.user ?? user!, res.onboarding ?? refreshed?.onboarding ?? null), {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!token) return;
    setError('');
    setNotice('');
    setResending(true);
    try {
      const res = await apiFetch<{
        message: string;
        emailSent?: boolean;
        verificationPreviewToken?: string;
      }>('/api/auth/resend-verification', { method: 'POST', token });
      writeVerificationPreviewToken(res.verificationPreviewToken ?? null);
      setPreviewCode(res.verificationPreviewToken ?? null);
      setEmailSent(Boolean(res.emailSent));
      if (res.verificationPreviewToken) setCode(res.verificationPreviewToken);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue a new code.');
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-14">
        <div className="p-8 border border-neutral-200 rounded-xl bg-white">
          <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-neutral-900">
            Verify your email address
          </h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Every action on FreelanceHub is locked until this step is complete. Confirm{' '}
            <span className="font-semibold text-neutral-900">{user?.email}</span> to unlock your
            workspace.
          </p>

          {error && (
            <div
              className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
              role="alert"
            >
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-5 p-3.5 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {notice}
            </div>
          )}

          {!previewCode && (
            <div className="mt-5 p-3.5 text-xs text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-lg leading-relaxed">
              {emailSent
                ? 'A new verification code has been emailed to you. Check your inbox and spam folder.'
                : `Enter the verification code sent to ${user?.email ?? 'your email address'}. Check your inbox and spam folder.`}
            </div>
          )}

          {previewCode && (
            <div className="mt-5 p-4 text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-lg leading-relaxed">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Development verification code
              </p>
              <p className="mt-1 font-mono text-sm break-all">{previewCode}</p>
              <p className="mt-1 text-amber-800">
                Email delivery is not configured in this project, so the code is shown here and
                already filled in for you.
              </p>
            </div>
          )}

          <form onSubmit={handleVerify} className="mt-6 space-y-5" noValidate>
            <FormField
              label="Email verification code"
              htmlFor="verify-code"
              required
              hint="Paste the code issued for your account"
            >
              <input
                id="verify-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter verification code"
                className={inputClassName}
                autoComplete="one-time-code"
              />
            </FormField>

            <button
              type="submit"
              disabled={submitting}
              className="fh-btn w-full h-11 px-4 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Verify Email & Continue'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-3 text-xs text-neutral-600">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="font-semibold text-purple-700 hover:underline disabled:opacity-60"
            >
              {resending ? 'Issuing new code...' : 'Request a new code'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="hover:text-neutral-900 transition-colors"
            >
              Sign out
            </button>
          </div>

          <p className="mt-6 text-xs text-neutral-500 leading-relaxed">
            Without a verified email, FreelanceHub blocks assessments, interviews, messaging,
            proposals, profile changes and hiring actions. Need help?{' '}
            <Link to="/support" className="font-semibold text-purple-700 hover:underline">
              Contact support
            </Link>
            .
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
