import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { PasswordInput } from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export function SettingsPage() {
  const { user, token, clientProfile, refreshMe } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [emailProposals, setEmailProposals] = useState(true);
  const [emailMessages, setEmailMessages] = useState(true);
  const [emailProjectUpdates, setEmailProjectUpdates] = useState(true);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [about, setAbout] = useState('');
  const [sandboxVerified, setSandboxVerified] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setEmailProposals(user.notificationPrefs?.emailProposals ?? true);
    setEmailMessages(user.notificationPrefs?.emailMessages ?? true);
    setEmailProjectUpdates(user.notificationPrefs?.emailProjectUpdates ?? true);
    if (clientProfile) {
      setCompanyName(clientProfile.companyName);
      setIndustry(clientProfile.industry);
      setLocation(clientProfile.location);
      setAbout(clientProfile.about);
      setSandboxVerified(clientProfile.verifiedPaymentSandbox);
    }
  }, [user, clientProfile]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice('');
    setError('');
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/settings', {
        method: 'PUT',
        token,
        body: {
          fullName,
          notificationPrefs: {
            emailProposals,
            emailMessages,
            emailProjectUpdates,
            inAppAlerts: true,
          },
          clientProfile:
            user?.accountType === 'client'
              ? { companyName, industry, location, about, verifiedPaymentSandbox: sandboxVerified }
              : undefined,
        },
      });
      await refreshMe();
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setNotice('');
    setError('');
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        token,
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password update failed.');
    }
  };

  return (
    <WorkspaceLayout title="Account Settings" breadcrumb="Workspace / Settings">
      <div className="max-w-3xl space-y-6">
        {notice && (
          <div className="p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl fh-animate-fade-in">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl fh-animate-fade-in">
            {error}
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="p-7 bg-white border border-neutral-200 rounded-xl space-y-5">
          <h2 className="font-display text-lg font-bold text-neutral-900">Account & Notification Preferences</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" htmlFor="set-name" required>
              <input
                id="set-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClassName}
              />
            </FormField>
            <FormField label="Email Address" htmlFor="set-email">
              <input
                id="set-email"
                type="email"
                value={user?.email || ''}
                disabled
                className={`${inputClassName} bg-neutral-100 text-neutral-500`}
              />
            </FormField>
          </div>

          {user?.accountType === 'client' && (
            <div className="pt-4 border-t border-neutral-100 space-y-4">
              <h3 className="font-display text-base font-bold text-neutral-900">Client Organization & Payment Verification</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Company Name" htmlFor="set-comp">
                  <input
                    id="set-comp"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Industry" htmlFor="set-ind">
                  <input
                    id="set-ind"
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Location" htmlFor="set-loc">
                  <input
                    id="set-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>
              <FormField label="Organization Overview" htmlFor="set-about">
                <textarea
                  id="set-about"
                  rows={3}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  className={textareaClassName}
                />
              </FormField>
              <label className="flex items-start gap-3 p-3.5 border border-neutral-200 rounded-lg bg-neutral-50 text-xs text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sandboxVerified}
                  onChange={(e) => setSandboxVerified(e.target.checked)}
                  className="mt-0.5 accent-purple-700"
                />
                <span>
                  Verify organization billing profile (FreelanceHub protects account privacy and never stores raw card numbers).
                </span>
              </label>
            </div>
          )}

          <div className="pt-4 border-t border-neutral-100 space-y-2.5 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailProposals}
                onChange={(e) => setEmailProposals(e.target.checked)}
                className="accent-purple-700"
              />
              <span>Notify me about proposal updates and awards</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailMessages}
                onChange={(e) => setEmailMessages(e.target.checked)}
                className="accent-purple-700"
              />
              <span>Notify me when new direct messages arrive</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailProjectUpdates}
                onChange={(e) => setEmailProjectUpdates(e.target.checked)}
                className="accent-purple-700"
              />
              <span>Notify me about project approvals and completion reviews</span>
            </label>
          </div>

          <button
            type="submit"
            className="fh-btn px-5 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
          >
            Save Settings
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="p-7 bg-white border border-neutral-200 rounded-xl space-y-4">
          <h2 className="font-display text-lg font-bold text-neutral-900">Change Password</h2>
          <FormField label="Current Password" htmlFor="chg-cur" required>
            <PasswordInput
              id="chg-cur"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </FormField>
          <FormField label="New Password" htmlFor="chg-new" required hint="Minimum 8 characters">
            <PasswordInput
              id="chg-new"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </FormField>
          <button
            type="submit"
            className="fh-btn px-5 h-11 text-sm font-semibold text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-lg hover:bg-neutral-200"
          >
            Update Password
          </button>
        </form>
      </div>
    </WorkspaceLayout>
  );
}
