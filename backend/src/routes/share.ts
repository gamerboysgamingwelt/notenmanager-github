import { Router } from 'express';
import { db } from '../db/database';

const router = Router();

router.get('/:token', (req, res) => {
  const token = req.params.token;
  if (!token || token.length < 10) {
    res.status(404).json({ error: 'Ungültiger Freigabe-Link' });
    return;
  }

  const user = db
    .prepare('SELECT id, name, school_class, school_year FROM users WHERE share_token = ?')
    .get(token) as
    | { id: number; name: string; school_class: string; school_year: string }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'Freigabe-Link nicht gefunden oder widerrufen' });
    return;
  }

  const subjects = db
    .prepare(
      `SELECT id, short_name, full_name, teacher, is_promotion_subject
       FROM subjects WHERE user_id = ? ORDER BY is_promotion_subject DESC, short_name ASC`
    )
    .all(user.id);

  const grades = db
    .prepare(
      `SELECT id, subject_id, value, weight, type, date, note
       FROM grades WHERE user_id = ? ORDER BY date DESC, id DESC`
    )
    .all(user.id);

  res.json({
    owner: {
      name: user.name,
      school_class: user.school_class,
      school_year: user.school_year,
    },
    subjects,
    grades,
  });
});

export default router;
