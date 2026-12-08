import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

const dataDir = process.env.DATABASE_PATH
  ? path.dirname(path.resolve(process.env.DATABASE_PATH))
  : path.resolve(__dirname, '../../../data');
const uploadsRoot = path.join(dataDir, 'uploads', 'scans');
fs.mkdirSync(uploadsRoot, { recursive: true });

const ALLOWED_MIMES: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const gradeId = req.query.grade_id ? Number(req.query.grade_id) : null;
  const scans = gradeId
    ? db
        .prepare(
          `SELECT id, grade_id, mime_type, page_order, created_at
           FROM grade_scans WHERE user_id = ? AND grade_id = ? ORDER BY page_order ASC, id ASC`
        )
        .all(req.user!.id, gradeId)
    : db
        .prepare(
          `SELECT id, grade_id, mime_type, page_order, created_at
           FROM grade_scans WHERE user_id = ? ORDER BY created_at DESC`
        )
        .all(req.user!.id);
  res.json({ scans });
});

const uploadSchema = z.object({
  grade_id: z.number().int().positive(),
  mime_type: z.enum(['image/webp', 'image/jpeg', 'image/png', 'application/pdf']),
  data_base64: z.string().min(10).max(14_000_000),
  page_order: z.number().int().min(1).max(50).optional().default(1),
});

router.post('/', requireAuth, (req: AuthRequest, res) => {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültige Scan-Daten oder Dateiformat' });
    return;
  }

  const { grade_id, mime_type, data_base64, page_order } = parsed.data;
  const userId = req.user!.id;

  const grade = db
    .prepare('SELECT id FROM grades WHERE id = ? AND user_id = ?')
    .get(grade_id, userId);
  if (!grade) {
    res.status(404).json({ error: 'Zugehörige Note nicht gefunden' });
    return;
  }

  const ext = ALLOWED_MIMES[mime_type] || 'bin';
  const userDir = path.join(uploadsRoot, String(userId));
  fs.mkdirSync(userDir, { recursive: true });

  const fileName = `${grade_id}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const relPath = path.join(String(userId), fileName);
  const fullPath = path.join(uploadsRoot, relPath);

  const cleanB64 = data_base64.includes(',') ? data_base64.split(',')[1] : data_base64;
  const buf = Buffer.from(cleanB64, 'base64');
  if (buf.length > 10 * 1024 * 1024) {
    res.status(413).json({ error: 'Datei darf maximal 10 MB groß sein' });
    return;
  }

  fs.writeFileSync(fullPath, buf);

  const info = db
    .prepare(
      `INSERT INTO grade_scans (user_id, grade_id, file_path, mime_type, page_order)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(userId, grade_id, relPath, mime_type, page_order);

  const scan = db
    .prepare('SELECT id, grade_id, mime_type, page_order, created_at FROM grade_scans WHERE id = ?')
    .get(info.lastInsertRowid);

  res.status(201).json({ scan });
});

// Protected download/preview: owner OR parent with valid shareCode (when allow_scans = 1)
router.get('/:scanId', optionalAuth, (req: AuthRequest, res) => {
  const scanId = Number(req.params.scanId);
  if (Number.isNaN(scanId)) {
    res.status(400).json({ error: 'Ungültige Scan-ID' });
    return;
  }

  const scan = db
    .prepare('SELECT id, user_id, file_path, mime_type FROM grade_scans WHERE id = ?')
    .get(scanId) as { id: number; user_id: number; file_path: string; mime_type: string } | undefined;

  if (!scan) {
    res.status(404).json({ error: 'Scan nicht gefunden' });
    return;
  }

  let authorized = Boolean(req.user && req.user.id === scan.user_id);

  if (!authorized && typeof req.query.shareCode === 'string') {
    const code = req.query.shareCode.trim().toUpperCase();
    const link = db
      .prepare('SELECT user_id, allow_scans, expires_at FROM parent_share_links WHERE share_code = ?')
      .get(code) as { user_id: number; allow_scans: number; expires_at: string | null } | undefined;

    if (
      link &&
      link.user_id === scan.user_id &&
      link.allow_scans === 1 &&
      (!link.expires_at || new Date(link.expires_at).getTime() >= Date.now())
    ) {
      authorized = true;
    }
  }

  if (!authorized) {
    res.status(403).json({ error: 'Kein Zugriff auf diesen Scan' });
    return;
  }

  const fullPath = path.join(uploadsRoot, scan.file_path);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Datei auf dem Server nicht gefunden' });
    return;
  }

  res.setHeader('Content-Type', scan.mime_type);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  fs.createReadStream(fullPath).pipe(res);
});

router.delete('/:scanId', requireAuth, (req: AuthRequest, res) => {
  const scanId = Number(req.params.scanId);
  const scan = db
    .prepare('SELECT id, file_path FROM grade_scans WHERE id = ? AND user_id = ?')
    .get(scanId, req.user!.id) as { id: number; file_path: string } | undefined;

  if (!scan) {
    res.status(404).json({ error: 'Scan nicht gefunden' });
    return;
  }

  const fullPath = path.join(uploadsRoot, scan.file_path);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  db.prepare('DELETE FROM grade_scans WHERE id = ? AND user_id = ?').run(scanId, req.user!.id);
  res.json({ ok: true });
});

export default router;
