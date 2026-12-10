import React, { useState } from 'react';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName, textareaClassName } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export function SupportPage() {
  const { user, token } = useAuth();
  const [reporterName, setReporterName] = useState(user?.fullName || '');
  const [reporterEmail, setReporterEmail] = useState(user?.email || '');
  const [targetType, setTargetType] = useState<'support' | 'user' | 'project'>('support');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const faqs = [
    {
      q: 'How can beginners win projects without client reviews yet?',
      a: 'Take skill-specific assessments and the AI Interview to earn verified scores and upload real portfolio samples. Clients compare applicants using assessment scores, portfolios, and proposals side-by-side.',
    },
    {
      q: 'Why do new client projects wait for Admin approval?',
      a: 'Admin moderation ensures every public brief includes clear deliverables, realistic budgets, and authentic contact intent before freelancers invest time writing proposals.',
    },
    {
      q: 'How does payment security work on FreelanceHub?',
      a: 'FreelanceHub protects client and freelancer privacy and never stores raw credit card details on platform servers.',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/reports', {
        method: 'POST',
        token,
        body: {
          reporterName: user?.fullName || reporterName,
          reporterEmail: user?.email || reporterEmail,
          targetType,
          subject,
          details,
        },
      });
      setSuccess(res.message);
      setSubject('');
      setDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support request.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = `https://wa.me/923258110049?text=${encodeURIComponent(
    [subject && `Subject: ${subject}`, details && `Details: ${details}`]
      .filter(Boolean)
      .join('\n') || 'Hi, I need help with FreelanceHub.'
  )}`;

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-sm font-semibold text-purple-700 mb-2">Help & Trust Center</p>
            <h1 className="font-display text-3xl font-bold text-neutral-900">Help and Support</h1>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Review marketplace guidelines or submit a support inquiry, verification request, or safety report directly to our moderation team.
            </p>
          </div>

          <div className="p-5 bg-white border border-emerald-200 rounded-xl">
            <h2 className="font-display text-sm font-bold text-neutral-900">Need a fast reply?</h2>
            <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
              Message us directly on WhatsApp. Your message goes straight to our team and we reply there.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="fh-btn mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#25D366] rounded-lg hover:bg-[#1EBE57]"
            >
              Chat on WhatsApp
            </a>
          </div>

          <div className="space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="p-5 bg-white border border-neutral-200 rounded-xl">
                <h2 className="font-display text-sm font-bold text-neutral-900">{faq.q}</h2>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="p-8 bg-white border border-neutral-200 rounded-xl space-y-5 fh-animate-fade-up">
            <h2 className="font-display text-xl font-bold text-neutral-900">Submit Support Request or Report</h2>
            {error && <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in">{error}</div>}
            {success && <div className="p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg fh-animate-fade-in">{success}</div>}

            {!user && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Your Name" htmlFor="sup-name" required>
                  <input
                    id="sup-name"
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Enter your full name"
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Email Address" htmlFor="sup-email" required>
                  <input
                    id="sup-email"
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className={inputClassName}
                  />
                </FormField>
              </div>
            )}

            <FormField label="Request Category" htmlFor="sup-type" required>
              <select
                id="sup-type"
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'support' | 'user' | 'project')}
                className={selectClassName}
              >
                <option value="support">General Support / Verification Request</option>
                <option value="user">Report Suspicious Account</option>
                <option value="project">Report Suspicious Project</option>
              </select>
            </FormField>

            <FormField label="Subject" htmlFor="sup-subject" required>
              <input
                id="sup-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Summarize your issue or report"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Details" htmlFor="sup-details" required>
              <textarea
                id="sup-details"
                rows={5}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Include relevant project IDs, profile links, or context..."
                className={textareaClassName}
              />
            </FormField>

            <button
              type="submit"
              disabled={submitting}
              className="fh-btn w-full h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Send Support Request'}
            </button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
