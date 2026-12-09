import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, UPLOADS_DIR } from '../db/database.ts';
import { requireAuth, assertPlainString } from '../middleware/security.ts';

const router = express.Router();

const ALLOWED_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_BYTES = 5 * 1024 * 1024;

router.post('/uploads', requireAuth, async (req, res) => {
  const filename = assertPlainString(req.body?.filename, 140);
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
  const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';

  const ext = ALLOWED_MIME[mimeType];
  if (!ext) {
    res.status(400).json({ error: 'Unsupported file type. Allowed formats: PDF, PNG, JPEG, WebP.' });
    return;
  }
  if (!base64Data) {
    res.status(400).json({ error: 'File payload is empty.' });
    return;
  }

  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] ?? '' : base64Data;
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    res.status(400).json({ error: 'File must be non-empty and under 5 MB.' });
    return;
  }

  const storedName = `${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, storedName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs.writeFileSync(targetPath, buffer);
  } catch {
    // On read-only hosts rely on PostgreSQL durable storage
  }

  try {
    await db.saveUploadedFile(storedName, mimeType, buffer);
  } catch (err) {
    console.error('PostgreSQL upload store error:', err);
  }

  res.status(201).json({
    file: {
      name: filename || storedName,
      url: `/api/uploads/${storedName}`,
      size: buffer.length,
      mimeType,
    },
  });
});

router.get('/uploads/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename);
  if (!/^[a-f0-9-]+\.(pdf|png|jpg|webp)$/i.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, safeName);
  if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolvedPath);
    return;
  }

  try {
    const stored = await db.readUploadedFile(safeName);
    if (stored) {
      res.setHeader('Content-Type', stored.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(stored.data);
      return;
    }
  } catch (err) {
    console.error('PostgreSQL upload read error:', err);
  }

  res.status(404).json({ error: 'Uploaded file not found.' });
});

export default router;
