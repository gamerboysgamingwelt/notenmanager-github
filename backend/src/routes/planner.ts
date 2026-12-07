import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();

const timetableSchema = z.object({
  day_of_week: z.number().int().min(1).max(5),
  period: z.number().int().min(1).max(10),
  subject_short: z.string().min(1).max(20),
  room: z.string().max(20).optional().default(''),
  teacher: z.string().max(40).optional().default(''),
});

router.get('/timetable', requireAuth, (req: AuthRequest, res) => {
  const entries = db
    .prepare(
      `SELECT id, day_of_week, period, subject_short, room, teacher
       FROM timetable_entries WHERE user_id = ? ORDER BY day_of_week ASC, period ASC`
    )
    .all(req.user!.id);
  res.json({ entries });
});

router.put('/timetable', requireAuth, (req: AuthRequest, res) => {
  const parsed = timetableSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültiger Stundenplan-Eintrag' });
    return;
  }
  const { day_of_week, period, subject_short, room, teacher } = parsed.data;
  db.prepare(
    `INSERT INTO timetable_entries (user_id, day_of_week, period, subject_short, room, teacher)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, day_of_week, period)
     DO UPDATE SET subject_short = excluded.subject_short, room = excluded.room, teacher = excluded.teacher`
  ).run(req.user!.id, day_of_week, period, subject_short.trim(), room.trim(), teacher.trim());

  res.json({ ok: true });
});

router.delete('/timetable/:day/:period', requireAuth, (req: AuthRequest, res) => {
  const day = Number(req.params.day);
  const period = Number(req.params.period);
  db.prepare(
    'DELETE FROM timetable_entries WHERE user_id = ? AND day_of_week = ? AND period = ?'
  ).run(req.user!.id, day, period);
  res.json({ ok: true });
});

const taskSchema = z.object({
  subject_short: z.string().max(20).optional().default(''),
  title: z.string().min(1, 'Aufgabe erforderlich').max(200),
  due_date: z.string().max(20).optional().default(''),
  priority: z.enum(['normal', 'hoch']).optional().default('normal'),
});

router.get('/tasks', requireAuth, (req: AuthRequest, res) => {
  const tasks = db
    .prepare(
      `SELECT id, subject_short, title, due_date, priority, done, created_at
       FROM tasks WHERE user_id = ? ORDER BY done ASC, due_date ASC, id DESC`
    )
    .all(req.user!.id);
  res.json({ tasks });
});

router.post('/tasks', requireAuth, (req: AuthRequest, res) => {
  const parsed = taskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Aufgabe' });
    return;
  }
  const { subject_short, title, due_date, priority } = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO tasks (user_id, subject_short, title, due_date, priority, done)
       VALUES (?, ?, ?, ?, ?, 0)`
    )
    .run(req.user!.id, subject_short.trim(), title.trim(), due_date.trim(), priority);

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ task });
});

router.patch('/tasks/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const done = req.body?.done ? 1 : 0;
  db.prepare('UPDATE tasks SET done = ? WHERE id = ? AND user_id = ?').run(done, id, req.user!.id);
  res.json({ ok: true });
});

router.delete('/tasks/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

export default router;
