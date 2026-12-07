import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { GRADE_TYPES } from './grades';

const router = Router();

router.get('/export', requireAuth, (req: AuthRequest, res) => {
  const includeTokens = req.query.includeTokens === 'true';
  const userId = req.user!.id;

  const subjects = db
    .prepare('SELECT id, short_name, full_name, teacher, is_promotion_subject FROM subjects WHERE user_id = ?')
    .all(userId) as Array<{
    id: number;
    short_name: string;
    full_name: string;
    teacher: string;
    is_promotion_subject: number;
  }>;

  const grades = db
    .prepare('SELECT subject_id, value, weight, type, date, note FROM grades WHERE user_id = ?')
    .all(userId) as Array<{
    subject_id: number;
    value: number;
    weight: number;
    type: string;
    date: string;
    note: string;
  }>;

  const feeds = db
    .prepare('SELECT label, url, category, color FROM ical_feeds WHERE user_id = ?')
    .all(userId) as Array<{ label: string; url: string; category: string; color: string }>;

  const subjectMap = new Map(subjects.map((s) => [s.id, s.short_name]));

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'Realschul-Notenmanager',
    profile: {
      name: req.user!.name,
      school_class: req.user!.school_class,
      school_year: req.user!.school_year,
      notify_3d: Boolean(req.user!.notify_3d),
      notify_1d: Boolean(req.user!.notify_1d),
      notify_day_of: Boolean(req.user!.notify_day_of),
    },
    subjects: subjects.map((s) => ({
      short_name: s.short_name,
      full_name: s.full_name,
      teacher: s.teacher,
      is_promotion_subject: Boolean(s.is_promotion_subject),
    })),
    grades: grades
      .map((g) => ({
        subject_short_name: subjectMap.get(g.subject_id) || '',
        value: g.value,
        weight: g.weight,
        type: g.type,
        date: g.date,
        note: g.note,
      }))
      .filter((g) => g.subject_short_name),
    ical_feeds: feeds.map((f) => ({
      label: f.label,
      url: includeTokens ? f.url : '',
      category: f.category,
      color: f.color,
    })),
  };

  res.json(payload);
});

const importSchema = z.object({
  mode: z.enum(['overwrite', 'merge']),
  data: z.object({
    version: z.number().optional(),
    profile: z
      .object({
        name: z.string().max(80).optional(),
        school_class: z.string().max(20).optional(),
        school_year: z.string().max(20).optional(),
        notify_3d: z.boolean().optional(),
        notify_1d: z.boolean().optional(),
        notify_day_of: z.boolean().optional(),
      })
      .optional(),
    subjects: z.array(
      z.object({
        short_name: z.string().min(1).max(12),
        full_name: z.string().min(1).max(80),
        teacher: z.string().max(80).optional().default(''),
        is_promotion_subject: z.boolean().default(true),
      })
    ),
    grades: z.array(
      z.object({
        subject_short_name: z.string().min(1).max(12),
        value: z.number().min(0).max(15),
        weight: z.number().min(0.25).max(10),
        type: z.string().min(1).max(60),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        note: z.string().max(250).optional().default(''),
      })
    ),
    ical_feeds: z
      .array(
        z.object({
          label: z.string().min(1).max(80),
          url: z.string().max(1000).optional().default(''),
          category: z.string().max(50).optional().default('Gesamt'),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#e11d48'),
        })
      )
      .optional()
      .default([]),
  }),
});

router.post('/import', requireAuth, (req: AuthRequest, res) => {
  const parsed = importSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: `Ungültige Backup-Datei: ${parsed.error.errors[0]?.message || 'Schema-Fehler'}`,
    });
    return;
  }

  const { mode, data } = parsed.data;
  const userId = req.user!.id;

  let subjectsAdded = 0;
  let gradesAdded = 0;
  let feedsAdded = 0;

  const tx = db.transaction(() => {
    if (mode === 'overwrite') {
      db.prepare('DELETE FROM grades WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM subjects WHERE user_id = ?').run(userId);
      if (data.ical_feeds.some((f) => f.url)) {
        db.prepare('DELETE FROM ical_feeds WHERE user_id = ?').run(userId);
      }
    }

    if (data.profile) {
      db.prepare(
        `UPDATE users SET
          school_class = COALESCE(?, school_class),
          school_year = COALESCE(?, school_year),
          notify_3d = COALESCE(?, notify_3d),
          notify_1d = COALESCE(?, notify_1d),
          notify_day_of = COALESCE(?, notify_day_of)
         WHERE id = ?`
      ).run(
        data.profile.school_class ?? null,
        data.profile.school_year ?? null,
        data.profile.notify_3d !== undefined ? (data.profile.notify_3d ? 1 : 0) : null,
        data.profile.notify_1d !== undefined ? (data.profile.notify_1d ? 1 : 0) : null,
        data.profile.notify_day_of !== undefined ? (data.profile.notify_day_of ? 1 : 0) : null,
        userId
      );
    }

    const findSubj = db.prepare(
      'SELECT id FROM subjects WHERE user_id = ? AND lower(short_name) = lower(?)'
    );
    const insertSubj = db.prepare(
      'INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject) VALUES (?, ?, ?, ?, ?)'
    );

    const subjIdByShort = new Map<string, number>();

    for (const s of data.subjects) {
      const existing = findSubj.get(userId, s.short_name) as { id: number } | undefined;
      if (existing) {
        subjIdByShort.set(s.short_name.toLowerCase(), existing.id);
      } else {
        const info = insertSubj.run(
          userId,
          s.short_name.trim(),
          s.full_name.trim(),
          s.teacher.trim(),
          s.is_promotion_subject ? 1 : 0
        );
        subjIdByShort.set(s.short_name.toLowerCase(), Number(info.lastInsertRowid));
        subjectsAdded++;
      }
    }

    const findGrade = db.prepare(
      `SELECT id FROM grades
       WHERE user_id = ? AND subject_id = ? AND value = ? AND weight = ? AND type = ? AND date = ? AND note = ?`
    );
    const insertGrade = db.prepare(
      'INSERT INTO grades (user_id, subject_id, value, weight, type, date, note) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    for (const g of data.grades) {
      const subjectId = subjIdByShort.get(g.subject_short_name.toLowerCase());
      if (!subjectId) continue;
      if (mode === 'merge') {
        const dup = findGrade.get(userId, subjectId, g.value, g.weight, g.type, g.date, g.note);
        if (dup) continue;
      }
      insertGrade.run(userId, subjectId, g.value, g.weight, g.type, g.date, g.note);
      gradesAdded++;
    }

    const findFeed = db.prepare('SELECT id FROM ical_feeds WHERE user_id = ? AND url = ?');
    const insertFeed = db.prepare(
      'INSERT INTO ical_feeds (user_id, label, url, category, color) VALUES (?, ?, ?, ?, ?)'
    );

    for (const f of data.ical_feeds) {
      if (!f.url || !f.url.trim()) continue;
      if (mode === 'merge' && findFeed.get(userId, f.url.trim())) continue;
      insertFeed.run(userId, f.label.trim(), f.url.trim(), f.category, f.color);
      feedsAdded++;
    }
  });

  tx();
  res.json({ ok: true, subjectsAdded, gradesAdded, feedsAdded });
});

export default router;
