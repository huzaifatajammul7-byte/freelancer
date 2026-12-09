import React, { useEffect, useState } from 'react';
import { Trash2, ExternalLink } from 'lucide-react';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { StaggerGrid, StaggerCard } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFileToServer, resolveApiUrl } from '../lib/api';
import type { PortfolioItem } from '../types';

export function PortfolioPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Web Application');
  const [description, setDescription] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPortfolio = async () => {
    if (!token) return;
    const res = await apiFetch<{ items: PortfolioItem[] }>('/api/portfolio', { token });
    setItems(res.items);
  };

  useEffect(() => {
    loadPortfolio().catch(() => {});
  }, [token]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file, token);
      setImageUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSuccess('');
    try {
      await apiFetch('/api/portfolio', {
        method: 'POST',
        token,
        body: { title, category, description, deliverables, liveUrl, repoUrl, imageUrl },
      });
      setTitle('');
      setDescription('');
      setDeliverables('');
      setLiveUrl('');
      setRepoUrl('');
      setImageUrl('');
      setSuccess('Portfolio sample published to your profile.');
      await loadPortfolio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add portfolio item.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    await apiFetch(`/api/portfolio/${id}`, { method: 'DELETE', token });
    await loadPortfolio();
  };

  return (
    <WorkspaceLayout title="Portfolio Projects" breadcrumb="Freelancer / Work Samples">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 p-6 bg-white border border-neutral-200 rounded-xl space-y-4 h-fit fh-animate-fade-up"
        >
          <h2 className="font-display text-lg font-bold text-neutral-900">Add Portfolio Project</h2>
          {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg fh-animate-fade-in">{error}</p>}
          {success && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-lg fh-animate-fade-in">{success}</p>}

          <FormField label="Project Title" htmlFor="port-title" required>
            <input
              id="port-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Real-Time Inventory Portal"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Category" htmlFor="port-cat" required>
            <input
              id="port-cat"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Web Application / UI Design / API"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Description & Outcome" htmlFor="port-desc" required>
            <textarea
              id="port-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the problem, architecture, and measurable results..."
              className={textareaClassName}
            />
          </FormField>

          <FormField label="Deliverables" htmlFor="port-deliv">
            <input
              id="port-deliv"
              type="text"
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
              placeholder="React SPA, REST API, Unit tests"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Live Demo URL (https://)" htmlFor="port-live">
            <input
              id="port-live"
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://..."
              className={inputClassName}
            />
          </FormField>

          <FormField label="Code Repository URL (https://)" htmlFor="port-repo">
            <input
              id="port-repo"
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
              className={inputClassName}
            />
          </FormField>

          <FormField label="Screenshot / Thumbnail (PNG/JPEG)" htmlFor="port-img">
            <input
              id="port-img"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageUpload}
              className="block w-full text-xs text-neutral-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-neutral-300 file:bg-white file:text-xs file:font-semibold"
            />
            {uploading && (
              <div className="mt-2">
                <Spinner label="Uploading image..." />
              </div>
            )}
          </FormField>

          <button
            type="submit"
            className="fh-btn w-full h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
          >
            Add Portfolio Project
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold text-neutral-900">Published Work Samples ({items.length})</h2>
          {items.length === 0 ? (
            <div className="p-8 bg-white border border-neutral-200 rounded-xl text-sm text-neutral-600 fh-animate-fade-in">
              No portfolio items added yet. Add your first real work sample using the form.
            </div>
          ) : (
            <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {items.map((item) => (
                <StaggerCard
                  key={item.id}
                  hoverLift
                  className="group fh-card-hover bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-neutral-100 border-b border-neutral-200 overflow-hidden">
                    <img
                      src={resolveApiUrl(item.imageUrl)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover fh-img-zoom"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-purple-700">{item.category}</p>
                      <h3 className="font-display text-base font-bold text-neutral-900 mt-0.5">{item.title}</h3>
                      <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                    <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                      <div className="flex items-center gap-3 text-xs font-semibold">
                        {item.liveUrl && (
                          <a href={item.liveUrl} target="_blank" rel="noopener noreferrer" className="text-purple-700 hover:underline inline-flex items-center gap-1">
                            <span>Demo</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </StaggerCard>
              ))}
            </StaggerGrid>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
