import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { buildBavarianDefaultSubjects } from '../services/defaultSubjects';

const router = Router();

const subjectSchema = z.object({
  short_name: z.string().min(1, 'Kürzel erforderlich').max(12),
  full_name: z.string().min(1, 'Fachname erforderlich').max(80),
  teacher: z.string().max(80).optional().default(''),
  is_promotion_subject: z.boolean().optional().default(true),
  weighting_mode: z.enum(['2:1', '1:1']).optional().default('2:1'),
});

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const subjects = db
    .prepare(
      `SELECT id, short_name, full_name, teacher, is_promotion_subject, weighting_mode, created_at
       FROM subjects WHERE user_id = ? ORDER BY is_promotion_subject DESC, short_name ASC`
    )
    .all(req.user!.id);

  const grades = db
    .prepare(
      `SELECT id, subject_id, value, weight, type, date, note, semester, tendency, calendar_event_uid, created_at
       FROM grades WHERE user_id = ? ORDER BY date DESC, id DESC`
    )
    .all(req.user!.id);

  res.json({ subjects, grades });
});

router.post('/', requireAuth, (req: AuthRequest, res) => {
  const parsed = subjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Fachdaten' });
    return;
  }

  const { short_name, full_name, teacher, is_promotion_subject, weighting_mode } = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject, weighting_mode)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      short_name.trim(),
      full_name.trim(),
      teacher.trim(),
      is_promotion_subject ? 1 : 0,
      weighting_mode
    );

  const subject = db
    .prepare('SELECT id, short_name, full_name, teacher, is_promotion_subject, weighting_mode, created_at FROM subjects WHERE id = ?')
    .get(info.lastInsertRowid);

  res.status(201).json({ subject });
});

router.put('/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = subjectSchema.safeParse(req.body);
  if (!parsed.success || Number.isNaN(id)) {
    res.status(400).json({ error: 'Ungültige Eingaben' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM subjects WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Fach nicht gefunden' });
    return;
  }

  const { short_name, full_name, teacher, is_promotion_subject, weighting_mode } = parsed.data;
  db.prepare(
    `UPDATE subjects SET short_name = ?, full_name = ?, teacher = ?, is_promotion_subject = ?, weighting_mode = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    short_name.trim(),
    full_name.trim(),
    teacher.trim(),
    is_promotion_subject ? 1 : 0,
    weighting_mode,
    id,
    req.user!.id
  );

  const subject = db
    .prepare('SELECT id, short_name, full_name, teacher, is_promotion_subject, weighting_mode, created_at FROM subjects WHERE id = ?')
    .get(id);

  res.json({ subject });
});

router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM subjects WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Fach nicht gefunden' });
    return;
  }
  res.json({ ok: true });
});

// Bulk import (e.g. from Zwischenzeugnis-Scanner)
const bulkImportSchema = z.object({
  items: z.array(
    z.object({
      short_name: z.string().min(1).max(12),
      full_name: z.string().min(1).max(80),
      teacher: z.string().max(80).optional().default(''),
      is_promotion_subject: z.boolean().default(true),
      grades: z.array(
        z.object({
          value: z.number().min(0).max(15),
          weight: z.number().min(0.25).max(10),
          type: z.string().min(1).max(50),
          date: z.string().min(4).max(20),
          note: z.string().max(200).optional().default(''),
        })
      ),
    })
  ),
});

router.post('/bulk-import', requireAuth, (req: AuthRequest, res) => {
  const parsed = bulkImportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Importdaten' });
    return;
  }

  const userId = req.user!.id;
  let subjectsCreated = 0;
  let gradesCreated = 0;

  const findSubj = db.prepare(
    'SELECT id FROM subjects WHERE user_id = ? AND lower(short_name) = lower(?)'
  );
  const insertSubj = db.prepare(
    'INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject) VALUES (?, ?, ?, ?, ?)'
  );
  const insertGrade = db.prepare(
    'INSERT INTO grades (user_id, subject_id, value, weight, type, date, note) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const tx = db.transaction(() => {
    for (const item of parsed.data.items) {
      let existing = findSubj.get(userId, item.short_name.trim()) as { id: number } | undefined;
      let subjectId: number;
      if (existing) {
        subjectId = existing.id;
      } else {
        const info = insertSubj.run(
          userId,
          item.short_name.trim(),
          item.full_name.trim(),
          item.teacher.trim(),
          item.is_promotion_subject ? 1 : 0
        );
        subjectId = Number(info.lastInsertRowid);
        subjectsCreated++;
      }

      for (const g of item.grades) {
        insertGrade.run(userId, subjectId, g.value, g.weight, g.type, g.date, g.note || '');
        gradesCreated++;
      }
    }
  });

  tx();
  res.status(201).json({ subjectsCreated, gradesCreated });
});

router.post('/seed-defaults', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const school_type = typeof req.body?.school_type === 'string' ? req.body.school_type : req.user!.school_type || 'realschule';
  const branch = typeof req.body?.branch === 'string' ? req.body.branch : req.user!.branch || 'I';
  const branch3b = ['We', 'EG', 'Ku', 'Soz'].includes(req.body?.branch3b) ? req.body.branch3b : 'We';
  const religion = ['K', 'Ev', 'Eth'].includes(req.body?.religion) ? req.body.religion : 'K';
  const sport = ['Sm', 'Sw'].includes(req.body?.sport) ? req.body.sport : 'Sm';

  const defaults = buildBavarianDefaultSubjects({ school_type, branch, branch3b, religion, sport });

  const findSubj = db.prepare(
    'SELECT id FROM subjects WHERE user_id = ? AND lower(short_name) = lower(?)'
  );
  const insertSubj = db.prepare(
    'INSERT INTO subjects (user_id, short_name, full_name, teacher, is_promotion_subject) VALUES (?, ?, ?, ?, ?)'
  );

  let added = 0;
  const tx = db.transaction(() => {
    for (const s of defaults) {
      if (!findSubj.get(userId, s.short_name)) {
        insertSubj.run(userId, s.short_name, s.full_name, '', s.is_promotion_subject);
        added++;
      }
    }
  });
  tx();

  res.json({ ok: true, added });
});

export default router;
