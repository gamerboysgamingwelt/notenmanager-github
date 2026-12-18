import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '../db/database';
import {
  AuthRequest,
  isAdminEmail,
  requireAuth,
  signToken,
  setAuthCookie,
  clearAuthCookie,
} from '../middleware/auth';
import { buildBavarianDefaultSubjects } from '../services/defaultSubjects';

const router = Router();

const registerSchema = z.object({
  email: z.string().trim().email('Ungültige E-Mail-Adresse').max(120),
  password: z.string().min(6, 'Passwort muss mindestens 6 Zeichen haben').max(100),
  name: z.string().trim().min(1, 'Name ist erforderlich').max(80),
  school_class: z.string().max(20).optional().default(''),
  school_year: z.string().max(20).optional().default('2026/2027'),
  school_type: z
    .enum([
      'realschule',
      'gymnasium_mittel',
      'gymnasium_ober',
      'fos_bos',
      'mittelschule',
      'grundschule',
      'berufsschule',
      'custom',
    ])
    .optional()
    .default('realschule'),
  grading_scale: z.enum(['1-6', '0-15']).optional().default('1-6'),
  branch: z.string().max(40).optional().default('I'),
  branch3b: z.enum(['We', 'EG', 'Ku', 'Soz']).optional().default('We'),
  religion: z.enum(['K', 'Ev', 'Eth']).optional().default('K'),
  sport: z.enum(['Sm', 'Sw']).optional().default('Sm'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Bitte gib eine gültige E-Mail-Adresse ein.'),
  password: z.string().min(1, 'Bitte gib dein Passwort ein.'),
});

const profileSchema = z.object({
  name: z.string().min(1).max(80),
  school_class: z.string().max(20),
  school_year: z.string().max(20),
  school_type: z.string().max(40).optional(),
  grading_scale: z.enum(['1-6', '0-15']).optional(),
  branch: z.string().max(40).optional(),
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Eingaben' });
    return;
  }

  const {
    email,
    password,
    name,
    school_class,
    school_year,
    school_type,
    grading_scale,
    branch,
    branch3b,
    religion,
    sport,
  } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'E-Mail-Adresse ist bereits registriert' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, school_class, school_year, school_type, grading_scale, branch)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      normalizedEmail,
      passwordHash,
      name.trim(),
      school_class.trim(),
      school_year.trim(),
      school_type,
      grading_scale,
      branch
    );

  const userId = Number(info.lastInsertRowid);

  // Standardfächer passend zur gewählten bayerischen Schulart anlegen
  const defaultSubjects = buildBavarianDefaultSubjects({
    school_type,
    branch,
    branch3b,
    religion,
    sport,
  });

  const insertDefaultSubj = db.prepare(
    'INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject, weighting_mode) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const seedTx = db.transaction(() => {
    for (const s of defaultSubjects) {
      insertDefaultSubj.run(
        userId,
        s.short_name,
        s.full_name,
        '',
        s.is_promotion_subject,
        s.weighting_mode || '2:1'
      );
    }
  });
  seedTx();

  const token = signToken(userId);
  setAuthCookie(res, token, req);

  const user = db
    .prepare(
      `SELECT id, email, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
       FROM users WHERE id = ?`
    )
    .get(userId) as Record<string, unknown>;

  res.status(201).json({ user: { ...user, is_admin: isAdminEmail(String(user.email || '')) } });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige E-Mail oder Passwort' });
    return;
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, email, password_hash, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
       FROM users WHERE lower(email) = ?`
    )
    .get(normalizedEmail) as
    | {
        id: number;
        email: string;
        password_hash: string;
        name: string;
        school_class: string;
        school_year: string;
        school_type: string;
        grading_scale: string;
        branch: string;
        share_token: string | null;
        notify_3d: number;
        notify_1d: number;
        notify_day_of: number;
      }
    | undefined;

  if (!row) {
    res.status(401).json({ error: 'E-Mail oder Passwort falsch' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, row.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'E-Mail oder Passwort falsch' });
    return;
  }

  const token = signToken(row.id);
  setAuthCookie(res, token, req);

  const { password_hash: _, ...user } = row;
  res.json({ user: { ...user, is_admin: isAdminEmail(user.email) } });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req: AuthRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Profil-Daten' });
    return;
  }

  db.prepare(
    `UPDATE users SET
      name = ?,
      school_class = ?,
      school_year = ?,
      school_type = COALESCE(?, school_type),
      grading_scale = COALESCE(?, grading_scale),
      branch = COALESCE(?, branch)
     WHERE id = ?`
  ).run(
    parsed.data.name.trim(),
    parsed.data.school_class.trim(),
    parsed.data.school_year.trim(),
    parsed.data.school_type ?? null,
    parsed.data.grading_scale ?? null,
    parsed.data.branch ?? null,
    req.user!.id
  );

  const user = db
    .prepare(
      `SELECT id, email, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
       FROM users WHERE id = ?`
    )
    .get(req.user!.id) as Record<string, unknown>;

  res.json({ user: { ...user, is_admin: isAdminEmail(String(user.email || '')) } });
});

router.post('/share-token', requireAuth, (req: AuthRequest, res) => {
  const token = crypto.randomBytes(18).toString('base64url');
  db.prepare('UPDATE users SET share_token = ? WHERE id = ?').run(token, req.user!.id);
  res.json({ share_token: token });
});

router.delete('/share-token', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE users SET share_token = NULL WHERE id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// OAuth Ersteinrichtung abschließen (Schulart, Klasse, Zweig, Religion, Sport -> Standardfächer)
const completeSetupSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  school_class: z.string().max(20).optional().default(''),
  school_year: z.string().max(20).optional().default('2026/2027'),
  school_type: z
    .enum([
      'realschule',
      'gymnasium_mittel',
      'gymnasium_ober',
      'fos_bos',
      'mittelschule',
      'grundschule',
      'berufsschule',
      'custom',
    ])
    .default('realschule'),
  grading_scale: z.enum(['1-6', '0-15']).default('1-6'),
  branch: z.string().max(40).default('I'),
  branch3b: z.enum(['We', 'EG', 'Ku', 'Soz']).optional().default('We'),
  religion: z.enum(['K', 'Ev', 'Eth']).optional().default('K'),
  sport: z.enum(['Sm', 'Sw']).optional().default('Sm'),
});

router.post('/complete-setup', requireAuth, (req: AuthRequest, res) => {
  const parsed = completeSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültige Einrichtungsdaten' });
    return;
  }
  const d = parsed.data;
  const userId = req.user!.id;

  db.prepare(
    `UPDATE users SET
      name = COALESCE(?, name),
      school_class = ?,
      school_year = ?,
      school_type = ?,
      grading_scale = ?,
      branch = ?
     WHERE id = ?`
  ).run(d.name?.trim() || null, d.school_class.trim(), d.school_year.trim(), d.school_type, d.grading_scale, d.branch, userId);

  const defaults = buildBavarianDefaultSubjects({
    school_type: d.school_type,
    branch: d.branch,
    branch3b: d.branch3b,
    religion: d.religion,
    sport: d.sport,
  });

  const findSubj = db.prepare('SELECT id FROM subjects WHERE user_id = ? AND lower(short_name) = lower(?)');
  const insertSubj = db.prepare(
    'INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject, weighting_mode) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const tx = db.transaction(() => {
    for (const s of defaults) {
      if (!findSubj.get(userId, s.short_name)) {
        insertSubj.run(userId, s.short_name, s.full_name, '', s.is_promotion_subject, s.weighting_mode || '2:1');
      }
    }
  });
  tx();

  const user = db
    .prepare(
      `SELECT id, email, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
       FROM users WHERE id = ?`
    )
    .get(userId);
  res.json({ user });
});

// Passwort ändern
const passwordChangeSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(6, 'Neues Passwort muss mindestens 6 Zeichen haben').max(100),
});

router.put('/password', requireAuth, async (req: AuthRequest, res) => {
  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Eingaben' });
    return;
  }
  const row = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(req.user!.id) as { password_hash: string } | undefined;
  if (!row || !(await bcrypt.compare(parsed.data.current_password, row.password_hash))) {
    res.status(401).json({ error: 'Aktuelles Passwort ist falsch' });
    return;
  }
  const newHash = await bcrypt.hash(parsed.data.new_password, 12);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.user!.id);
  res.json({ ok: true });
});

// Admin / Dev Live-Statistiken (nur marc.tafelmeier@web.de)
router.get('/admin/stats', requireAuth, (req: AuthRequest, res) => {
  if (!isAdminEmail(req.user?.email)) {
    res.status(403).json({ error: 'Nur für Admin/Dev' });
    return;
  }
  const count = (sql: string) => (db.prepare(sql).get() as { c: number }).c;
  res.json({
    users: count('SELECT COUNT(*) as c FROM users'),
    subjects: count('SELECT COUNT(*) as c FROM subjects'),
    grades: count('SELECT COUNT(*) as c FROM grades'),
    feeds: count('SELECT COUNT(*) as c FROM ical_feeds'),
    pushSubscriptions: count('SELECT COUNT(*) as c FROM push_subscriptions'),
    feedbackOpen: count("SELECT COUNT(*) as c FROM feedback WHERE status IN ('Neu', 'In Arbeit', 'Geplant')"),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// Admin / Dev Nutzerliste (nur marc.tafelmeier@web.de, ohne Passwort-Hashes)
router.get('/admin/users', requireAuth, (req: AuthRequest, res) => {
  if (!isAdminEmail(req.user?.email)) {
    res.status(403).json({ error: 'Nur für Admin/Dev' });
    return;
  }
  const users = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.school_class, u.school_year, u.school_type, u.grading_scale, u.created_at,
              (SELECT COUNT(*) FROM subjects s WHERE s.user_id = u.id) AS subject_count,
              (SELECT COUNT(*) FROM grades g WHERE g.user_id = u.id) AS grade_count
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all();
  res.json({ users });
});

// DSGVO Art. 17: Recht auf Löschung (Account + alle Daten unwiderruflich löschen)
router.delete('/account', requireAuth, (req: AuthRequest, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  clearAuthCookie(res);
  res.json({ ok: true });
});

export default router;
