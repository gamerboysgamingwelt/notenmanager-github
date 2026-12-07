import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();

export const GRADE_TYPES = [
  'Schulaufgabe',
  'Kurzarbeit',
  'Stegreifaufgabe (Ex)',
  'Abfrage / Mündlich',
  'Referat',
  'Hausaufgabe',
  'Mitarbeit / Praktisch',
] as const;

const gradeSchema = z.object({
  subject_id: z.number().int().positive(),
  value: z.number().min(0, 'Note/Punkte zwischen 0 und 15').max(15, 'Note/Punkte zwischen 0 und 15'),
  weight: z.number().min(0.25).max(10),
  type: z.string().min(1, 'Art des Leistungsnachweises erforderlich').max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum im Format YYYY-MM-DD'),
  note: z.string().max(250).optional().default(''),
  semester: z.enum(['1', '2']).optional().default('1'),
  tendency: z.enum(['', '+', '-']).optional().default(''),
  calendar_event_uid: z.string().max(200).nullable().optional(),
});

router.post('/', requireAuth, (req: AuthRequest, res) => {
  const parsed = gradeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Notendaten' });
    return;
  }

  const subject = db
    .prepare('SELECT id FROM subjects WHERE id = ? AND user_id = ?')
    .get(parsed.data.subject_id, req.user!.id);

  if (!subject) {
    res.status(404).json({ error: 'Fach nicht gefunden' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO grades (user_id, subject_id, value, weight, type, date, note, semester, tendency, calendar_event_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      parsed.data.subject_id,
      parsed.data.value,
      parsed.data.weight,
      parsed.data.type,
      parsed.data.date,
      parsed.data.note.trim(),
      parsed.data.semester,
      parsed.data.tendency,
      parsed.data.calendar_event_uid || null
    );

  const grade = db
    .prepare(
      'SELECT id, subject_id, value, weight, type, date, note, semester, tendency, calendar_event_uid, created_at FROM grades WHERE id = ?'
    )
    .get(info.lastInsertRowid);

  res.status(201).json({ grade });
});

router.put('/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = gradeSchema.safeParse(req.body);
  if (!parsed.success || Number.isNaN(id)) {
    res.status(400).json({ error: parsed.error?.errors[0]?.message || 'Ungültige Notendaten' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM grades WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Note nicht gefunden' });
    return;
  }

  db.prepare(
    `UPDATE grades SET subject_id = ?, value = ?, weight = ?, type = ?, date = ?, note = ?, semester = ?, tendency = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    parsed.data.subject_id,
    parsed.data.value,
    parsed.data.weight,
    parsed.data.type,
    parsed.data.date,
    parsed.data.note.trim(),
    parsed.data.semester,
    parsed.data.tendency,
    id,
    req.user!.id
  );

  const grade = db
    .prepare(
      'SELECT id, subject_id, value, weight, type, date, note, semester, tendency, calendar_event_uid, created_at FROM grades WHERE id = ?'
    )
    .get(id);

  res.json({ grade });
});

router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM grades WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Note nicht gefunden' });
    return;
  }
  res.json({ ok: true });
});

export default router;
