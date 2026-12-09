import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFileToServer } from '../lib/api';
import type { EducationEntry, ExperienceEntry } from '../types';

export function EditProfilePage() {
  const { user, token, freelancerProfile, refreshMe } = useAuth();

  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [hourlyRate, setHourlyRate] = useState('45');
  const [location, setLocation] = useState('');
  const [about, setAbout] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'clients_only'>('public');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [cvFile, setCvFile] = useState<{ name: string; url: string; uploadedAt: string } | null>(null);
  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([]);

  const [saving, setSaving] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!freelancerProfile) return;
    setFullName(freelancerProfile.fullName);
    setTitle(freelancerProfile.title);
    setHourlyRate(String(freelancerProfile.hourlyRate));
    setLocation(freelancerProfile.location);
    setAbout(freelancerProfile.about);
    setSkillsText(freelancerProfile.skills.join(', '));
    setProfileVisibility(freelancerProfile.profileVisibility);
    setAvatarUrl(freelancerProfile.avatarUrl);
    setCvFile(freelancerProfile.cvFile);
    setEducation(freelancerProfile.education);
    setExperience(freelancerProfile.experience);
  }, [freelancerProfile]);

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingCv(true);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file, token);
      setCvFile({ name: uploaded.name, url: uploaded.url, uploadedAt: new Date().toISOString() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CV upload failed.');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingAvatar(true);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file, token);
      setAvatarUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const addEducation = () => {
    setEducation((prev) => [
      ...prev,
      { id: `edu-${Date.now()}`, institution: '', degree: '', year: '' },
    ]);
  };

  const addExperience = () => {
    setExperience((prev) => [
      ...prev,
      { id: `exp-${Date.now()}`, role: '', company: '', period: '', summary: '' },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch('/api/freelancers/me', {
        method: 'PUT',
        token,
        body: {
          fullName,
          title,
          hourlyRate: Number(hourlyRate),
          location,
          about,
          skills,
          profileVisibility,
          avatarUrl,
          cvFile,
          education,
          experience,
        },
      });
      await refreshMe();
      setMessage('Your freelancer profile has been updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Edit Freelancer Profile"
      breadcrumb="Freelancer / Profile Settings"
      action={
        user ? (
          <Link
            to={`/freelancers/${user.id}`}
            className="fh-btn px-4 py-2 text-xs font-semibold text-neutral-900 border border-neutral-300 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
          >
            View Public Profile
          </Link>
        ) : undefined
      }
    >
      <form onSubmit={handleSave} className="max-w-3xl space-y-6">
        {message && (
          <div className="p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl fh-animate-fade-in">
            {message}
          </div>
        )}
        {error && (
          <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl fh-animate-fade-in">
            {error}
          </div>
        )}

        <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-5">
          <h2 className="font-display text-lg font-bold text-neutral-900">Core Identity & Rates</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" htmlFor="ep-name" required>
              <input
                id="ep-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Professional Title" htmlFor="ep-title" required>
              <input
                id="ep-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Full-Stack React & Node.js Developer"
                className={inputClassName}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Hourly Rate (USD)" htmlFor="ep-rate" required>
              <input
                id="ep-rate"
                type="number"
                min={5}
                max={1000}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className={inputClassName}
              />
            </FormField>
            <FormField label="Location" htmlFor="ep-location">
              <input
                id="ep-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country or Remote"
                className={inputClassName}
              />
            </FormField>
            <FormField label="Profile Visibility" htmlFor="ep-visibility">
              <select
                id="ep-visibility"
                value={profileVisibility}
                onChange={(e) => setProfileVisibility(e.target.value as 'public' | 'clients_only')}
                className={selectClassName}
              >
                <option value="public">Public Marketplace</option>
                <option value="clients_only">Signed-In Clients Only</option>
              </select>
            </FormField>
          </div>

          <FormField label="About You" htmlFor="ep-about">
            <textarea
              id="ep-about"
              rows={4}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Summarize your technical strengths, approach, and collaboration style..."
              className={textareaClassName}
            />
          </FormField>

          <FormField
            label="Skills (comma-separated)"
            htmlFor="ep-skills"
            hint="Used for skill-based project matching."
          >
            <input
              id="ep-skills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Node.js, MongoDB, CSS3"
              className={inputClassName}
            />
          </FormField>
        </div>

        <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-5">
          <h2 className="font-display text-lg font-bold text-neutral-900">Profile Picture & CV Upload</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormField label="Upload Profile Photo (PNG/JPEG/WebP)" htmlFor="ep-avatar">
              <input
                id="ep-avatar"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                className="block w-full text-xs text-neutral-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-neutral-300 file:bg-white file:text-xs file:font-semibold hover:file:bg-neutral-50"
              />
              {uploadingAvatar && (
                <div className="mt-2">
                  <Spinner label="Uploading photo..." />
                </div>
              )}
              {avatarUrl && <p className="text-xs text-emerald-700 mt-1 fh-animate-fade-in">Photo attached.</p>}
            </FormField>

            <FormField label="Upload Curriculum Vitae (PDF, max 5MB)" htmlFor="ep-cv">
              <input
                id="ep-cv"
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={handleCvUpload}
                className="block w-full text-xs text-neutral-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-neutral-300 file:bg-white file:text-xs file:font-semibold hover:file:bg-neutral-50"
              />
              {uploadingCv && (
                <div className="mt-2">
                  <Spinner label="Uploading CV..." />
                </div>
              )}
              {cvFile && (
                <p className="text-xs text-emerald-700 mt-1 fh-animate-fade-in">
                  Uploaded: {cvFile.name}
                </p>
              )}
            </FormField>
          </div>
        </div>

        {/* Education */}
        <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-neutral-900">Education</h2>
            <button
              type="button"
              onClick={addEducation}
              className="fh-btn px-3 py-1.5 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50"
            >
              Add Education
            </button>
          </div>
          {education.map((ed, idx) => (
            <div key={ed.id} className="p-4 border border-neutral-200 rounded-lg space-y-3 fh-animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Institution" htmlFor={`edu-inst-${idx}`}>
                  <input
                    id={`edu-inst-${idx}`}
                    type="text"
                    value={ed.institution}
                    onChange={(e) => {
                      const next = [...education];
                      next[idx] = { ...ed, institution: e.target.value };
                      setEducation(next);
                    }}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Degree / Program" htmlFor={`edu-deg-${idx}`}>
                  <input
                    id={`edu-deg-${idx}`}
                    type="text"
                    value={ed.degree}
                    onChange={(e) => {
                      const next = [...education];
                      next[idx] = { ...ed, degree: e.target.value };
                      setEducation(next);
                    }}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Year" htmlFor={`edu-yr-${idx}`}>
                  <input
                    id={`edu-yr-${idx}`}
                    type="text"
                    value={ed.year}
                    onChange={(e) => {
                      const next = [...education];
                      next[idx] = { ...ed, year: e.target.value };
                      setEducation(next);
                    }}
                    className={inputClassName}
                  />
                </FormField>
              </div>
              <button
                type="button"
                onClick={() => setEducation((prev) => prev.filter((item) => item.id !== ed.id))}
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Remove Entry
              </button>
            </div>
          ))}
        </div>

        {/* Work Experience */}
        <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-neutral-900">Work Experience</h2>
            <button
              type="button"
              onClick={addExperience}
              className="fh-btn px-3 py-1.5 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50"
            >
              Add Experience
            </button>
          </div>
          {experience.map((ex, idx) => (
            <div key={ex.id} className="p-4 border border-neutral-200 rounded-lg space-y-3 fh-animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Role" htmlFor={`exp-role-${idx}`}>
                  <input
                    id={`exp-role-${idx}`}
                    type="text"
                    value={ex.role}
                    onChange={(e) => {
                      const next = [...experience];
                      next[idx] = { ...ex, role: e.target.value };
                      setExperience(next);
                    }}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Company / Client" htmlFor={`exp-comp-${idx}`}>
                  <input
                    id={`exp-comp-${idx}`}
                    type="text"
                    value={ex.company}
                    onChange={(e) => {
                      const next = [...experience];
                      next[idx] = { ...ex, company: e.target.value };
                      setExperience(next);
                    }}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Period" htmlFor={`exp-per-${idx}`}>
                  <input
                    id={`exp-per-${idx}`}
                    type="text"
                    value={ex.period}
                    onChange={(e) => {
                      const next = [...experience];
                      next[idx] = { ...ex, period: e.target.value };
                      setExperience(next);
                    }}
                    placeholder="2023 – 2026"
                    className={inputClassName}
                  />
                </FormField>
              </div>
              <FormField label="Summary" htmlFor={`exp-sum-${idx}`}>
                <textarea
                  id={`exp-sum-${idx}`}
                  rows={2}
                  value={ex.summary}
                  onChange={(e) => {
                    const next = [...experience];
                    next[idx] = { ...ex, summary: e.target.value };
                    setExperience(next);
                  }}
                  className={textareaClassName}
                />
              </FormField>
              <button
                type="button"
                onClick={() => setExperience((prev) => prev.filter((item) => item.id !== ex.id))}
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Remove Entry
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="fh-btn px-6 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
        >
          {saving ? 'Saving Profile...' : 'Save Profile Changes'}
        </button>
      </form>
    </WorkspaceLayout>
  );
}
