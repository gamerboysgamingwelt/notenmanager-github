import ical, { VEvent } from 'node-ical';
import { db } from '../db/database';

export interface IcalFeedRow {
  id: number;
  user_id: number;
  label: string;
  url: string;
  category: string;
  color: string;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
}

const EXAM_REGEXES: RegExp[] = [
  /schulaufgabe/i,
  /\bsa\b/i,
  /klassenarbeit/i,
  /kurzarbeit/i,
  /\bka\b/i,
  /stegreifaufgabe/i,
  /\bex\b/i,
  /leistungsnachweis/i,
  /\bln\b/i,
  /mündlich|muendlich/i,
  /speaking/i,
  /\btest\b/i,
  /prüfung|pruefung/i,
  /referat/i,
  /klausur/i,
  /nachschreib/i,
  /abschluss/i,
];

const KNOWN_SUBJECTS: Array<{ short: string; patterns: RegExp[] }> = [
  { short: 'D', patterns: [/\bdeutsch\b/i, /\bD\b/] },
  { short: 'E', patterns: [/\benglisch\b/i, /\bE\b/] },
  { short: 'M', patterns: [/\bmathe(?:matik)?\b/i, /\bM\b/] },
  { short: 'Ph', patterns: [/\bphysik\b/i, /\bPh\b/] },
  { short: 'C', patterns: [/\bchemie\b/i, /\bC\b/] },
  { short: 'B', patterns: [/\bbiologie\b/i, /\bB\b/] },
  { short: 'G', patterns: [/\bgeschichte\b/i, /\bG\b/] },
  { short: 'PuG', patterns: [/\bpolitik\b/i, /\bpug\b/i, /\bsozialkunde\b/i] },
  { short: 'Geo', patterns: [/\bgeographie\b/i, /\berdkunde\b/i, /\bGeo\b/] },
  { short: 'IT', patterns: [/\binformationstechnologie\b/i, /\binformatik\b/i, /\bIT\b/] },
  { short: 'BwR', patterns: [/\bbwr\b/i, /\bbetriebswirtschaft\b/i, /\brechnungswesen\b/i] },
  { short: 'WR', patterns: [/\bwirtschaft\b/i, /\bWR\b/] },
  { short: 'F', patterns: [/\bfranzösisch\b/i, /\bfranzoesisch\b/i] },
  { short: 'Ku', patterns: [/\bkunst\b/i, /\bKu\b/] },
  { short: 'Mu', patterns: [/\bmusik\b/i, /\bMu\b/] },
  { short: 'We', patterns: [/\bwerken\b/i, /\bWe\b/] },
  { short: 'Sm', patterns: [/\bsport\b/i, /\bSm\b/, /\bSw\b/] },
  { short: 'Ev', patterns: [/\bevangelisch/i, /\bEv\b/] },
  { short: 'Rk', patterns: [/\bkatholisch/i, /\bRk\b/] },
  { short: 'Eth', patterns: [/\bethik\b/i, /\bEth\b/] },
  { short: 'HE', patterns: [/\bhaushalt\b/i, /\bernährung\b/i, /\bHE\b/] },
];

function detectIsExam(
  title: string,
  description: string,
  categories: string,
  feedCategory: string
): boolean {
  const hay = `${title} ${description} ${categories} ${feedCategory}`;
  return EXAM_REGEXES.some((re) => re.test(hay));
}

function formatIcalDate(raw: Date, isAllDay: boolean): string {
  if (isAllDay) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(raw);
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}T00:00:00`;
  }
  return raw.toISOString();
}

function detectSubjectHint(title: string, description: string): string {
  const text = `${title} ${description}`;
  for (const subj of KNOWN_SUBJECTS) {
    if (subj.patterns.some((re) => re.test(text))) {
      return subj.short;
    }
  }
  return '';
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith('webcal://')) {
    return 'https://' + trimmed.slice('webcal://'.length);
  }
  return trimmed;
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    const host = u.hostname.toLowerCase();
    // Block localhost, internal Docker service names (no dot), and private/link-local IP ranges (SSRF protection)
    if (
      !host.includes('.') ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '0.0.0.0' ||
      host === '::1'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function testIcalUrl(url: string): Promise<{ ok: boolean; count: number; error?: string }> {
  try {
    const normalized = normalizeUrl(url);
    if (!isSafeExternalUrl(normalized)) {
      return { ok: false, count: 0, error: 'Ungültige oder nicht erlaubte externe Kalender-URL.' };
    }

    const data = await ical.async.fromURL(normalized);
    const events = Object.values(data).filter((item) => item && item.type === 'VEVENT');
    return { ok: true, count: events.length };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unbekannter Fehler beim Laden des Kalenders';
    return { ok: false, count: 0, error: msg };
  }
}

export async function syncFeed(feed: IcalFeedRow): Promise<{ synced: number; error?: string }> {
  if (feed.url.startsWith('manual://')) {
    return { synced: 0 };
  }
  try {
    const normalized = normalizeUrl(feed.url);
    if (!isSafeExternalUrl(normalized)) {
      return { synced: 0, error: 'Ungültige externe URL blockiert.' };
    }
    const data = await ical.async.fromURL(normalized);
    const events = Object.values(data).filter(
      (item): item is VEvent => Boolean(item && item.type === 'VEVENT' && item.start)
    );

    const deleteOld = db.prepare('DELETE FROM calendar_events WHERE feed_id = ?');
    const insertEvent = db.prepare(`
      INSERT OR REPLACE INTO calendar_events
        (feed_id, user_id, uid, title, description, location, start_date, end_date, all_day, category, color, is_exam, subject_hint)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const tx = db.transaction((items: VEvent[]) => {
      deleteOld.run(feed.id);
      for (const ev of items) {
        const startDate = ev.start instanceof Date ? ev.start : new Date(ev.start);
        if (Number.isNaN(startDate.getTime())) continue;
        const endDate = ev.end instanceof Date ? ev.end : ev.end ? new Date(ev.end) : null;
        const title = typeof ev.summary === 'string' ? ev.summary.trim() : 'Ohne Titel';
        const description = typeof ev.description === 'string' ? ev.description.trim() : '';
        const location = typeof ev.location === 'string' ? ev.location.trim() : '';
        const rawCats = (ev as unknown as { categories?: string | string[] }).categories;
        const categories = Array.isArray(rawCats)
          ? rawCats.join(' ')
          : typeof rawCats === 'string'
          ? rawCats
          : '';
        const allDay = ev.datetype === 'date' ? 1 : 0;
        const startIso = formatIcalDate(startDate, Boolean(allDay));
        const endIso =
          endDate && !Number.isNaN(endDate.getTime())
            ? formatIcalDate(endDate, Boolean(allDay))
            : null;
        const uid = ev.uid || `${feed.id}-${startIso}-${title}`;
        const isExam = detectIsExam(title, description, categories, feed.category) ? 1 : 0;
        const subjectHint = detectSubjectHint(title, `${description} ${categories}`);

        insertEvent.run(
          feed.id,
          feed.user_id,
          uid,
          title,
          description,
          location,
          startIso,
          endIso,
          allDay,
          feed.category,
          isExam ? '#e11d48' : feed.color,
          isExam,
          subjectHint
        );
      }
    });

    tx(events);

    db.prepare(`UPDATE ical_feeds SET last_synced_at = datetime('now'), last_error = NULL WHERE id = ?`).run(
      feed.id
    );

    return { synced: events.length };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync fehlgeschlagen';
    db.prepare(`UPDATE ical_feeds SET last_error = ? WHERE id = ?`).run(msg, feed.id);
    return { synced: 0, error: msg };
  }
}

export async function syncAllFeeds(): Promise<void> {
  const feeds = db.prepare('SELECT * FROM ical_feeds').all() as IcalFeedRow[];
  for (const feed of feeds) {
    await syncFeed(feed);
  }
}

export async function syncUserFeeds(userId: number): Promise<{ totalSynced: number; errors: string[] }> {
  const feeds = db.prepare('SELECT * FROM ical_feeds WHERE user_id = ?').all(userId) as IcalFeedRow[];
  let totalSynced = 0;
  const errors: string[] = [];
  for (const feed of feeds) {
    const res = await syncFeed(feed);
    totalSynced += res.synced;
    if (res.error) errors.push(`${feed.label}: ${res.error}`);
  }
  return { totalSynced, errors };
}
