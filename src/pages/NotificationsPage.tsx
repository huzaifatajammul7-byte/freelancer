import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WorkspaceLayout } from '../components/Layout';
import { Spinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Notification } from '../types';

export function NotificationsPage() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ notifications: Notification[] }>('/api/notifications', { token });
      setNotifications(res.notifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications().catch(() => {});
  }, [token]);

  const markRead = async (id?: string) => {
    if (!token) return;
    await apiFetch('/api/notifications/read', {
      method: 'POST',
      token,
      body: id ? { id } : {},
    });
    await loadNotifications();
  };

  return (
    <WorkspaceLayout
      title="Notifications"
      breadcrumb="Workspace / Alerts"
      action={
        notifications.some((n) => !n.read) ? (
          <button
            type="button"
            onClick={() => markRead()}
            className="fh-btn px-4 py-2 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 whitespace-nowrap"
          >
            Mark All Read
          </button>
        ) : undefined
      }
    >
      <div className="max-w-3xl bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-100">
        {loading ? (
          <div className="p-8">
            <Spinner label="Loading notifications..." />
          </div>
        ) : notifications.length === 0 ? (
          <p className="p-8 text-sm text-neutral-600 text-center fh-animate-fade-in">You are all caught up. No notifications yet.</p>
        ) : (
          notifications.map((n, idx) => (
            <div
              key={n.id}
              className={`fh-animate-fade-up p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                n.read ? 'bg-white' : 'bg-purple-50/40'
              }`}
              style={{ '--fh-delay': `${Math.min(idx, 6) * 45}ms` } as React.CSSProperties}
            >
              <div>
                <p className="text-xs font-semibold text-purple-700 uppercase">{n.type}</p>
                <p className="text-sm font-bold text-neutral-900 mt-0.5">{n.title}</p>
                <p className="text-xs text-neutral-600 mt-1">{n.message}</p>
                <p className="text-[11px] text-neutral-400 mt-1">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs font-medium text-neutral-600 hover:text-neutral-900 transition-colors whitespace-nowrap"
                  >
                    Mark Read
                  </button>
                )}
                <Link
                  to={n.link}
                  className="fh-btn px-3 py-1.5 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 whitespace-nowrap"
                >
                  Open →
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </WorkspaceLayout>
  );
}
