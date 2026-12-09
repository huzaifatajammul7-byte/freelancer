import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Paperclip, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, selectClassName, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFileToServer, resolveApiUrl } from '../lib/api';
import type { Message } from '../types';

interface ThreadSummary {
  threadId: string;
  partnerId: string;
  partnerName: string;
  messages: Message[];
  unreadCount: number;
}

interface Contact {
  id: string;
  fullName: string;
  accountType: string;
}

export function MessagesPage() {
  const { user, token } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPartnerId = searchParams.get('to') || '';

  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState(initialPartnerId);
  const [body, setBody] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadThreads = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ threads: ThreadSummary[]; contacts: Contact[] }>('/api/messages/threads', { token });
      setThreads(res.threads);
      setContacts(res.contacts);
      if (!selectedPartnerId) {
        if (res.threads.length > 0) setSelectedPartnerId(res.threads[0].partnerId);
        else if (res.contacts.length > 0) setSelectedPartnerId(res.contacts[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadThreads().catch(() => setLoading(false));
  }, [token]);

  const activeThread = threads.find((t) => t.partnerId === selectedPartnerId) ?? null;

  useEffect(() => {
    if (!token || !activeThread || activeThread.unreadCount === 0) return;
    apiFetch(`/api/messages/threads/${activeThread.threadId}/read`, { method: 'POST', token })
      .then(() => loadThreads())
      .catch(() => {});
  }, [activeThread?.threadId, token]);

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file, token);
      setAttachment({ name: uploaded.name, url: uploaded.url });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach file.');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedPartnerId) return;
    setError('');
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        token,
        body: { recipientId: selectedPartnerId, body, attachment },
      });
      setBody('');
      setAttachment(null);
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <WorkspaceLayout title="Messages" breadcrumb="Workspace / Direct Messaging & File Sharing">
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
        {/* Left Thread Sidebar */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-neutral-200 p-4 space-y-4">
          <FormField label="Select Conversation Partner" htmlFor="msg-partner">
            <select
              id="msg-partner"
              value={selectedPartnerId}
              onChange={(e) => setSelectedPartnerId(e.target.value)}
              className={selectClassName}
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.accountType})
                </option>
              ))}
            </select>
          </FormField>

          <div className="pt-2 border-t border-neutral-100 space-y-1.5">
            <p className="text-xs font-semibold text-neutral-500 px-1">Recent Threads</p>
            {threads.length === 0 ? (
              <p className="text-xs text-neutral-500 px-1 py-2">No conversations started yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.threadId}
                  type="button"
                  onClick={() => setSelectedPartnerId(t.partnerId)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-center justify-between ${
                    t.partnerId === selectedPartnerId
                      ? 'bg-purple-50 text-purple-900 font-semibold'
                      : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span className="text-sm truncate">{t.partnerName}</span>
                  {t.unreadCount > 0 && (
                    <span className="font-mono text-xs font-bold text-purple-700">{t.unreadCount}</span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Conversation Pane */}
        <div className="md:col-span-8 flex flex-col justify-between p-6">
          <div className="space-y-4 overflow-y-auto max-h-[360px] pr-1">
            {loading ? (
              <div className="py-12">
                <Spinner label="Loading conversations..." />
              </div>
            ) : !activeThread ? (
              <p className="text-sm text-neutral-500 py-10 text-center">
                Start a conversation with the selected member below.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {activeThread.messages.map((m) => {
                  const isMine = m.senderId === user?.id;
                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-lg px-4 py-3 rounded-xl text-sm leading-relaxed ${
                          isMine
                            ? 'bg-purple-700 text-white'
                            : 'bg-neutral-100 text-neutral-900 border border-neutral-200'
                        }`}
                      >
                        <p className={`text-[11px] font-semibold mb-1 ${isMine ? 'text-purple-200' : 'text-neutral-500'}`}>
                          {m.senderName} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p>{m.body}</p>
                        {m.attachment && (
                          <a
                            href={resolveApiUrl(m.attachment.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`mt-2 inline-flex items-center gap-1.5 text-xs underline ${
                              isMine ? 'text-white' : 'text-purple-700'
                            }`}
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>{m.attachment.name}</span>
                          </a>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>

          <form onSubmit={handleSend} className="pt-4 mt-4 border-t border-neutral-200 space-y-3">
            {error && <p className="text-xs text-red-700 fh-animate-fade-in">{error}</p>}
            <FormField label="Write a Message" htmlFor="msg-body">
              <textarea
                id="msg-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Discuss deliverables, milestones, or clarify requirements..."
                className={textareaClassName}
              />
            </FormField>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer hover:text-purple-700 transition-colors">
                <Paperclip className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : attachment ? `Attached: ${attachment.name}` : 'Attach File (PDF/Image)'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileAttach}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="fh-btn inline-flex items-center gap-2 px-5 h-10 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
              >
                <Send className="w-4 h-4" />
                <span>Send Message</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
