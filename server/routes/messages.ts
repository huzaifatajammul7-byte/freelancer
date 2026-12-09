import express from 'express';
import { db } from '../db/database.ts';
import {
  optionalAuth,
  requireAuth,
  assertPlainString,
  isValidEmail,
  sanitizeSafeUrl,
  type AuthenticatedRequest,
} from '../middleware/security.ts';

const router = express.Router();

function buildThreadId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

router.get('/messages/threads', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const userMessages = db.state.messages.filter(
    (m) => m.senderId === userId || m.recipientId === userId
  );

  const threadMap = new Map<
    string,
    {
      threadId: string;
      partnerId: string;
      partnerName: string;
      messages: typeof userMessages;
      unreadCount: number;
    }
  >();

  for (const msg of userMessages) {
    const partnerId = msg.senderId === userId ? msg.recipientId : msg.senderId;
    const partnerName = msg.senderId === userId ? msg.recipientName : msg.senderName;
    if (!threadMap.has(msg.threadId)) {
      threadMap.set(msg.threadId, {
        threadId: msg.threadId,
        partnerId,
        partnerName,
        messages: [],
        unreadCount: 0,
      });
    }
    const entry = threadMap.get(msg.threadId)!;
    entry.messages.push(msg);
    if (msg.recipientId === userId && !msg.read) {
      entry.unreadCount += 1;
    }
  }

  const contacts = db.state.users
    .filter((u) => u.id !== userId && u.status === 'active' && u.accountType !== 'admin')
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      accountType: u.accountType,
    }));

  res.json({
    threads: Array.from(threadMap.values()),
    contacts,
  });
});

router.post('/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const sender = db.state.users.find((u) => u.id === req.auth!.userId);
  const recipientId = typeof req.body?.recipientId === 'string' ? req.body.recipientId : '';
  const recipient = db.state.users.find((u) => u.id === recipientId && u.status === 'active');
  const body = assertPlainString(req.body?.body, 3000);
  const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId : undefined;

  if (!sender || !recipient) {
    res.status(404).json({ error: 'Recipient account not found.' });
    return;
  }
  if (sender.id === recipient.id) {
    res.status(400).json({ error: 'You cannot send a message to yourself.' });
    return;
  }
  if (!body && !req.body?.attachment) {
    res.status(400).json({ error: 'Message text or file attachment is required.' });
    return;
  }

  let attachment: { name: string; url: string } | null = null;
  if (req.body?.attachment && typeof req.body.attachment === 'object') {
    const att = req.body.attachment as Record<string, unknown>;
    const safeUrl = sanitizeSafeUrl(att.url);
    if (safeUrl) {
      attachment = {
        name: assertPlainString(att.name, 140) || 'attachment',
        url: safeUrl,
      };
    }
  }

  const message = {
    id: db.newId('msg'),
    threadId: buildThreadId(sender.id, recipient.id),
    senderId: sender.id,
    senderName: sender.fullName,
    recipientId: recipient.id,
    recipientName: recipient.fullName,
    projectId,
    body: body || 'Shared an attachment.',
    attachment,
    read: false,
    createdAt: new Date().toISOString(),
  };

  db.state.messages.push(message);
  db.addNotification(
    recipient.id,
    'message',
    `New message from ${sender.fullName}`,
    body.slice(0, 100) || 'Sent you a file attachment.',
    '/messages'
  );
  db.persist();

  res.status(201).json({ message });
});

router.post('/messages/threads/:threadId/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  let updated = 0;
  for (const m of db.state.messages) {
    if (m.threadId === req.params.threadId && m.recipientId === userId && !m.read) {
      m.read = true;
      updated += 1;
    }
  }
  if (updated > 0) db.persist();
  res.json({ updated });
});

router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const notifications = db.state.notifications.filter((n) => n.userId === req.auth!.userId);
  res.json({ notifications });
});

router.post('/notifications/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = typeof req.body?.id === 'string' ? req.body.id : null;
  for (const n of db.state.notifications) {
    if (n.userId === req.auth!.userId && (!id || n.id === id)) {
      n.read = true;
    }
  }
  db.persist();
  res.json({ message: 'Notifications updated.' });
});

router.post('/reports', optionalAuth, (req: AuthenticatedRequest, res) => {
  const user = req.auth ? db.state.users.find((u) => u.id === req.auth!.userId) : null;
  const reporterName = user?.fullName || assertPlainString(req.body?.reporterName, 120);
  const reporterEmail = user?.email || assertPlainString(req.body?.reporterEmail, 254).toLowerCase();
  const targetType = req.body?.targetType;
  const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId : undefined;
  const subject = assertPlainString(req.body?.subject, 160);
  const details = assertPlainString(req.body?.details, 2500);

  if (!reporterName || !isValidEmail(reporterEmail)) {
    res.status(400).json({ error: 'Please provide your name and a valid email address.' });
    return;
  }
  if (targetType !== 'support' && targetType !== 'user' && targetType !== 'project') {
    res.status(400).json({ error: 'Invalid report category.' });
    return;
  }
  if (subject.length < 4 || details.length < 15) {
    res.status(400).json({ error: 'Please provide a clear subject and details (min 15 characters).' });
    return;
  }

  const report = {
    id: db.newId('rep'),
    reporterId: user?.id ?? null,
    reporterName,
    reporterEmail,
    targetType,
    targetId,
    subject,
    details,
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };

  db.state.reports.unshift(report);
  db.persist();
  res.status(201).json({ report, message: 'Your request has been logged for review by our team.' });
});

export default router;
