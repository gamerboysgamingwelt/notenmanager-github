import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { getVapidPublicKey, isPushConfigured, sendPushToUser } from '../services/pushService';

const router = Router();

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

const settingsSchema = z.object({
  notify_3d: z.boolean(),
  notify_1d: z.boolean(),
  notify_day_of: z.boolean(),
});

router.get('/config', requireAuth, (req: AuthRequest, res) => {
  const count = db
    .prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE user_id = ?')
    .get(req.user!.id) as { c: number };

  res.json({
    enabled: isPushConfigured(),
    vapidPublicKey: getVapidPublicKey(),
    subscriptionCount: count.c,
    settings: {
      notify_3d: Boolean(req.user!.notify_3d),
      notify_1d: Boolean(req.user!.notify_1d),
      notify_day_of: Boolean(req.user!.notify_day_of),
    },
  });
});

router.post('/subscribe', requireAuth, (req: AuthRequest, res) => {
  const parsed = subscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültige Push-Subscription' });
    return;
  }

  db.prepare(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`
  ).run(req.user!.id, parsed.data.endpoint, parsed.data.keys.p256dh, parsed.data.keys.auth);

  res.status(201).json({ ok: true });
});

router.post('/unsubscribe', requireAuth, (req: AuthRequest, res) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(
      req.user!.id,
      endpoint
    );
  }
  res.json({ ok: true });
});

router.put('/settings', requireAuth, (req: AuthRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ungültige Benachrichtigungs-Einstellungen' });
    return;
  }

  db.prepare('UPDATE users SET notify_3d = ?, notify_1d = ?, notify_day_of = ? WHERE id = ?').run(
    parsed.data.notify_3d ? 1 : 0,
    parsed.data.notify_1d ? 1 : 0,
    parsed.data.notify_day_of ? 1 : 0,
    req.user!.id
  );

  res.json({ ok: true, settings: parsed.data });
});

router.post('/test', requireAuth, async (req: AuthRequest, res) => {
  if (!isPushConfigured()) {
    res.status(503).json({ error: 'Web-Push ist auf dem Server nicht konfiguriert (VAPID-Keys fehlen).' });
    return;
  }

  const result = await sendPushToUser(req.user!.id, {
    title: 'Realschul-Notenmanager',
    body: 'Test-Benachrichtigung erfolgreich! Du erhältst jetzt Erinnerungen zu deinen Prüfungen.',
    tag: 'test-notification',
    url: '/',
  });

  if (result.sent === 0) {
    res.status(400).json({
      error: 'Kein aktives Gerät gefunden. Bitte aktiviere zuerst Push-Benachrichtigungen im Browser.',
    });
    return;
  }

  res.json({ ok: true, sent: result.sent });
});

export default router;
