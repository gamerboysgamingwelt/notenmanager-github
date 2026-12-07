import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { IcalFeedRow, syncFeed, syncUserFeeds, testIcalUrl } from '../services/icalService';

const router = Router();

const feedSchema = z.object({
  label: z.string().min(1, 'Bezeichnung erforderlich').max(80),
  url: z.string().min(8, 'Gültige iCal-URL erforderlich').max(1000),
  category: z.string().min(1).max(50).default('Gesamt'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Ungültiger Farbcode').default('#e11d48'),
});

router.get('/feeds', requireAuth, (req: AuthRequest, res) => {
  const feeds = db
    .prepare(
      `SELECT id, label, url, category, color, last_synced_at, last_error, created_at
       FROM ical_feeds WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(req.user!.id);
  res.json({ feeds });
});

router.post('/feeds/test', requireAuth, async (req: AuthRequest, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  if (!url.trim()) {
    res.status(400).json({ error: 'Bitte gib eine URL ein.' });
    return;
  }
  const result = await testIcalUrl(url);
  res.json(result);
});

router.post('/feeds', requireAuth, async (req: AuthRequest, res) => {
  const parsed = feedSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Feed-Daten' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO ical_feeds (user_id, label, url, category, color)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      parsed.data.label.trim(),
      parsed.data.url.trim(),
      parsed.data.category.trim(),
      parsed.data.color
    );

  const feed = db.prepare('SELECT * FROM ical_feeds WHERE id = ?').get(info.lastInsertRowid) as IcalFeedRow;
  const syncResult = await syncFeed(feed);
  const updatedFeed = db.prepare('SELECT * FROM ical_feeds WHERE id = ?').get(feed.id);

  res.status(201).json({ feed: updatedFeed, syncResult });
});

router.put('/feeds/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = feedSchema.safeParse(req.body);
  if (!parsed.success || Number.isNaN(id)) {
    res.status(400).json({ error: 'Ungültige Feed-Daten' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM ical_feeds WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Kalender-Link nicht gefunden' });
    return;
  }

  db.prepare(
    `UPDATE ical_feeds SET label = ?, url = ?, category = ?, color = ? WHERE id = ? AND user_id = ?`
  ).run(
    parsed.data.label.trim(),
    parsed.data.url.trim(),
    parsed.data.category.trim(),
    parsed.data.color,
    id,
    req.user!.id
  );

  const feed = db.prepare('SELECT * FROM ical_feeds WHERE id = ?').get(id) as IcalFeedRow;
  const syncResult = await syncFeed(feed);
  const updatedFeed = db.prepare('SELECT * FROM ical_feeds WHERE id = ?').get(id);

  res.json({ feed: updatedFeed, syncResult });
});

router.delete('/feeds/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM ical_feeds WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Kalender-Link nicht gefunden' });
    return;
  }
  res.json({ ok: true });
});

router.post('/sync', requireAuth, async (req: AuthRequest, res) => {
  const result = await syncUserFeeds(req.user!.id);
  res.json(result);
});

router.get('/events', requireAuth, (req: AuthRequest, res) => {
  const now = new Date();
  const pastLimit = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const futureLimit = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString();

  const events = db
    .prepare(
      `SELECT ce.id, ce.feed_id, ce.uid, ce.title, ce.description, ce.location,
              ce.start_date, ce.end_date, ce.all_day, ce.category, ce.color,
              ce.is_exam, ce.subject_hint,
              CASE WHEN g.id IS NOT NULL THEN 1 ELSE 0 END AS has_grade
       FROM calendar_events ce
       LEFT JOIN grades g ON g.user_id = ce.user_id AND g.calendar_event_uid = ce.uid
       WHERE ce.user_id = ? AND ce.start_date >= ? AND ce.start_date <= ?
       ORDER BY ce.start_date ASC`
    )
    .all(req.user!.id, pastLimit, futureLimit);

  res.json({ events });
});

const manualExamSchema = z.object({
  title: z.string().min(1, 'Titel erforderlich').max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum YYYY-MM-DD'),
  subject_hint: z.string().max(20).optional().default(''),
});

router.post('/manual-exam', requireAuth, (req: AuthRequest, res) => {
  const parsed = manualExamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Prüfungsdaten' });
    return;
  }

  const userId = req.user!.id;
  let manualFeed = db
    .prepare("SELECT id FROM ical_feeds WHERE user_id = ? AND url = 'manual://local'")
    .get(userId) as { id: number } | undefined;

  if (!manualFeed) {
    const fInfo = db
      .prepare(
        `INSERT INTO ical_feeds (user_id, label, url, category, color)
         VALUES (?, 'Manuelle Prüfungen', 'manual://local', 'Prüfungen', '#dc2626')`
      )
      .run(userId);
    manualFeed = { id: Number(fInfo.lastInsertRowid) };
  }

  const uid = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const startDate = `${parsed.data.date}T08:00:00`;
  db.prepare(
    `INSERT INTO calendar_events
      (feed_id, user_id, uid, title, description, location, start_date, end_date, all_day, category, color, is_exam, subject_hint)
     VALUES (?, ?, ?, ?, '', '', ?, NULL, 1, 'Manuell', '#dc2626', 1, ?)`
  ).run(manualFeed.id, userId, uid, parsed.data.title.trim(), startDate, parsed.data.subject_hint.trim());

  res.status(201).json({ ok: true });
});

router.delete('/events/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM calendar_events WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

export default router;
