import webpush from 'web-push';
import { db } from '../db/database';

let pushConfigured = false;

export function initWebPush(): void {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@notenmanager.ichbingamerboy.de';

  if (publicKey && privateKey && !publicKey.startsWith('your-')) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    pushConfigured = true;
  }
}

export function isPushConfigured(): boolean {
  return pushConfigured;
}

export function getVapidPublicKey(): string {
  return process.env.VAPID_PUBLIC_KEY || '';
}

export async function sendPushToUser(
  userId: number,
  payload: { title: string; body: string; tag?: string; url?: string }
): Promise<{ sent: number; failed: number }> {
  if (!pushConfigured) {
    return { sent: 0, failed: 0 };
  }

  const subs = db
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?')
    .all(userId) as Array<{ id: number; endpoint: string; p256dh: string; auth: string }>;

  let sent = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload)
      );
      sent++;
    } catch (err: unknown) {
      failed++;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
      }
    }
  }

  return { sent, failed };
}

export async function processScheduledReminders(): Promise<void> {
  if (!pushConfigured) return;

  // Use Europe/Berlin local time & enforce quiet hours (only notify between 07:00 and 21:00)
  const now = new Date();
  const berlinParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const getPart = (type: string) => berlinParts.find((p) => p.type === type)?.value || '';
  const todayStr = `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
  const currentHour = Number(getPart('hour'));

  if (currentHour < 7 || currentHour >= 21) {
    return;
  }

  const users = db
    .prepare(
      `SELECT DISTINCT u.id, u.notify_3d, u.notify_1d, u.notify_day_of
       FROM users u
       INNER JOIN push_subscriptions ps ON ps.user_id = u.id`
    )
    .all() as Array<{
    id: number;
    notify_3d: number;
    notify_1d: number;
    notify_day_of: number;
  }>;

  for (const user of users) {
    const events = db
      .prepare(
        `SELECT uid, title, start_date, is_exam, subject_hint
         FROM calendar_events
         WHERE user_id = ? AND substr(start_date, 1, 10) >= ?
         ORDER BY start_date ASC`
      )
      .all(user.id, todayStr) as Array<{
      uid: string;
      title: string;
      start_date: string;
      is_exam: number;
      subject_hint: string;
    }>;

    const dueItems: Array<{
      uid: string;
      evDateStr: string;
      ruleType: '3d' | '1d' | 'day_of';
      prefix: string;
      label: string;
    }> = [];

    for (const ev of events) {
      const evDateStr = ev.start_date.slice(0, 10);
      const diffMs =
        new Date(evDateStr + 'T00:00:00Z').getTime() - new Date(todayStr + 'T00:00:00Z').getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

      let ruleType: '3d' | '1d' | 'day_of' | null = null;
      let prefix = '';

      if (diffDays === 3 && user.notify_3d) {
        ruleType = '3d';
        prefix = 'In 3 Tagen';
      } else if (diffDays === 1 && user.notify_1d) {
        ruleType = '1d';
        prefix = 'Morgen';
      } else if (diffDays === 0 && user.notify_day_of && currentHour >= 7) {
        ruleType = 'day_of';
        prefix = 'Heute';
      }

      if (!ruleType) continue;

      const alreadySent = db
        .prepare(
          'SELECT id FROM sent_notifications WHERE user_id = ? AND event_uid = ? AND event_date = ? AND rule_type = ?'
        )
        .get(user.id, ev.uid, evDateStr, ruleType);

      if (alreadySent) continue;

      const label = ev.subject_hint ? `[${ev.subject_hint}] ${ev.title}` : ev.title;
      dueItems.push({ uid: ev.uid, evDateStr, ruleType, prefix, label });
    }

    if (dueItems.length === 0) continue;

    // Bundle all due reminders into ONE single notification so the user never gets spammed
    const title =
      dueItems.length === 1
        ? `${dueItems[0].prefix}: Erinnerung`
        : `${dueItems.length} anstehende Termine`;

    const body =
      dueItems.length === 1
        ? dueItems[0].label
        : dueItems
            .slice(0, 4)
            .map((item) => `• ${item.prefix}: ${item.label}`)
            .join('\n') + (dueItems.length > 4 ? `\n+ ${dueItems.length - 4} weitere` : '');

    const result = await sendPushToUser(user.id, {
      title,
      body,
      tag: `digest-${todayStr}`,
      url: '/',
    });

    if (result.sent > 0) {
      const insertSent = db.prepare(
        'INSERT OR IGNORE INTO sent_notifications (user_id, event_uid, event_date, rule_type) VALUES (?, ?, ?, ?)'
      );
      const tx = db.transaction(() => {
        for (const item of dueItems) {
          insertSent.run(user.id, item.uid, item.evDateStr, item.ruleType);
        }
      });
      tx();
    }
  }
}
