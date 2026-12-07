import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, isAdminEmail, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

const feedbackPostLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Zu viele Einsendungen. Bitte kurz warten.' },
});

const feedbackSchema = z.object({
  category: z.enum(['Vorschlag', 'Bug-Report']),
  title: z.string().min(3, 'Titel mindestens 3 Zeichen').max(120),
  description: z.string().min(5, 'Beschreibung mindestens 5 Zeichen').max(2000),
});

router.get('/', (_req, res) => {
  const items = db
    .prepare(
      `SELECT id, author_name, category, title, description, status, created_at
       FROM feedback ORDER BY created_at DESC LIMIT 50`
    )
    .all();
  res.json({ items });
});

router.post('/', feedbackPostLimiter, optionalAuth, async (req: AuthRequest, res) => {
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Ungültige Eingaben' });
    return;
  }

  const userId = req.user?.id ?? null;
  const authorName = req.user ? `${req.user.name}${req.user.school_class ? ` (${req.user.school_class})` : ''}` : 'Gast';

  const info = db
    .prepare(
      `INSERT INTO feedback (user_id, author_name, category, title, description, status)
       VALUES (?, ?, ?, ?, ?, 'Neu')`
    )
    .run(userId, authorName, parsed.data.category, parsed.data.title.trim(), parsed.data.description.trim());

  const item = db
    .prepare('SELECT id, author_name, category, title, description, status, created_at FROM feedback WHERE id = ?')
    .get(info.lastInsertRowid);

  // Send Discord Webhook Embed (Backend only!)
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (webhookUrl && webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    const isBug = parsed.data.category === 'Bug-Report';
    const embed = {
      title: `${isBug ? '🐛 Bug-Report' : '💡 Vorschlag'}: ${parsed.data.title.trim()}`,
      description: parsed.data.description.trim(),
      color: isBug ? 0xe11d48 : 0x0ea5e9,
      fields: [
        { name: 'Kategorie', value: parsed.data.category, inline: true },
        { name: 'Eingereicht von', value: authorName, inline: true },
        { name: 'Status', value: 'Neu', inline: true },
      ],
      footer: { text: 'Realschul-Notenmanager • notenmanager.ichbingamerboy.de' },
      timestamp: new Date().toISOString(),
    };

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] }),
      });
    } catch (err) {
      console.error('[Discord Webhook] Failed to send:', err);
    }
  }

  res.status(201).json({ item });
});

const statusSchema = z.object({
  status: z.enum(['Neu', 'In Arbeit', 'Geplant', 'Gefixt', 'Umgesetzt', 'Abgelehnt']),
});

router.patch('/:id/status', requireAuth, (req: AuthRequest, res) => {
  if (!isAdminEmail(req.user?.email)) {
    res.status(403).json({ error: 'Nur für Admin/Dev erlaubt' });
    return;
  }
  const id = Number(req.params.id);
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success || Number.isNaN(id)) {
    res.status(400).json({ error: 'Ungültiger Status' });
    return;
  }
  const result = db.prepare('UPDATE feedback SET status = ? WHERE id = ?').run(parsed.data.status, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Eintrag nicht gefunden' });
    return;
  }
  const item = db
    .prepare('SELECT id, author_name, category, title, description, status, created_at FROM feedback WHERE id = ?')
    .get(id);
  res.json({ item });
});

router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  if (!isAdminEmail(req.user?.email)) {
    res.status(403).json({ error: 'Nur für Admin/Dev erlaubt' });
    return;
  }
  const id = Number(req.params.id);
  db.prepare('DELETE FROM feedback WHERE id = ?').run(id);
  res.json({ ok: true });
});

export default router;
