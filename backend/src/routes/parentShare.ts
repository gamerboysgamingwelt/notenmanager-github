import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

router.get('/my-links', requireAuth, (req: AuthRequest, res) => {
  const links = db
    .prepare(
      `SELECT id, profile_id, share_code, permissions, allow_scans,
              CASE WHEN pin_hash IS NOT NULL THEN 1 ELSE 0 END AS has_pin,
              expires_at, created_at
       FROM parent_share_links WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(req.user!.id);
  res.json({ links });
});

const createSchema = z.object({
  profile_id: z.string().max(60).optional().default('default'),
  pin: z.string().max(20).optional().default(''),
  allow_scans: z.boolean().optional().default(false),
  expires_days: z.number().int().min(1).max(365).nullable().optional(),
});

router.post('/create', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültige Freigabe-Einstellungen' });
    return;
  }

  let code = generateShareCode();
  while (db.prepare('SELECT id FROM parent_share_links WHERE share_code = ?').get(code)) {
    code = generateShareCode();
  }

  const pinHash = parsed.data.pin.trim() ? await bcrypt.hash(parsed.data.pin.trim(), 10) : null;
  const expiresAt = parsed.data.expires_days
    ? new Date(Date.now() + parsed.data.expires_days * 86400_000).toISOString()
    : null;

  const info = db
    .prepare(
      `INSERT INTO parent_share_links (user_id, profile_id, share_code, pin_hash, permissions, allow_scans, expires_at)
       VALUES (?, ?, ?, ?, 'read_only', ?, ?)`
    )
    .run(
      req.user!.id,
      parsed.data.profile_id,
      code,
      pinHash,
      parsed.data.allow_scans ? 1 : 0,
      expiresAt
    );

  const link = db
    .prepare(
      `SELECT id, profile_id, share_code, permissions, allow_scans,
              CASE WHEN pin_hash IS NOT NULL THEN 1 ELSE 0 END AS has_pin,
              expires_at, created_at
       FROM parent_share_links WHERE id = ?`
    )
    .get(info.lastInsertRowid);

  res.status(201).json({ link });
});

router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM parent_share_links WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

// Public read-only parent endpoint: GET /api/shared/:shareCode
router.get('/:shareCode', async (req, res) => {
  const code = (req.params.shareCode || '').trim().toUpperCase();
  if (code.length < 4) {
    res.status(404).json({ error: 'Ungültiger Freigabe-Code' });
    return;
  }

  const link = db
    .prepare('SELECT * FROM parent_share_links WHERE share_code = ?')
    .get(code) as
    | {
        id: number;
        user_id: number;
        profile_id: string;
        share_code: string;
        pin_hash: string | null;
        allow_scans: number;
        expires_at: string | null;
      }
    | undefined;

  if (!link) {
    res.status(404).json({ error: 'Freigabe-Code nicht gefunden oder widerrufen' });
    return;
  }

  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
    res.status(410).json({ error: 'Dieser Freigabe-Code ist abgelaufen' });
    return;
  }

  if (link.pin_hash) {
    const providedPin = typeof req.query.pin === 'string' ? req.query.pin.trim() : '';
    if (!providedPin) {
      res.status(401).json({ error: 'PIN erforderlich', requiresPin: true });
      return;
    }
    const ok = await bcrypt.compare(providedPin, link.pin_hash);
    if (!ok) {
      res.status(403).json({ error: 'Falsche PIN' });
      return;
    }
  }

  const owner = db
    .prepare(
      'SELECT name, school_class, school_year, school_type, grading_scale, branch FROM users WHERE id = ?'
    )
    .get(link.user_id);

  const subjects = db
    .prepare(
      `SELECT id, short_name, full_name, teacher, is_promotion_subject, weighting_mode
       FROM subjects WHERE user_id = ? ORDER BY is_promotion_subject DESC, short_name ASC`
    )
    .all(link.user_id);

  const grades = db
    .prepare(
      `SELECT id, subject_id, value, weight, type, date, note, semester, tendency
       FROM grades WHERE user_id = ? ORDER BY date DESC, id DESC`
    )
    .all(link.user_id);

  const today = new Date().toISOString().slice(0, 10);
  const upcomingExams = db
    .prepare(
      `SELECT id, title, start_date, all_day, subject_hint, category
       FROM calendar_events
       WHERE user_id = ? AND is_exam = 1 AND substr(start_date, 1, 10) >= ?
       ORDER BY start_date ASC LIMIT 12`
    )
    .all(link.user_id, today);

  const scans = link.allow_scans
    ? db
        .prepare(
          `SELECT id, grade_id, mime_type, page_order, created_at
           FROM grade_scans WHERE user_id = ? ORDER BY page_order ASC, id ASC`
        )
        .all(link.user_id)
    : [];

  res.json({
    share_code: link.share_code,
    allow_scans: Boolean(link.allow_scans),
    owner,
    subjects,
    grades,
    upcomingExams,
    scans,
  });
});

export default router;
