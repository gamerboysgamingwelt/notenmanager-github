import { api } from './api';
import { CalendarEvent, PortalId, ProfileCalendarFeed } from '../types';

export interface PortalOption {
  id: PortalId;
  name: string;
  subtitle: string;
  requiresUrl: boolean;
  defaultLabel: string;
  placeholder: string;
  steps: [string, string];
}

export const PORTAL_OPTIONS: PortalOption[] = [
  {
    id: 'schulmanager',
    name: 'Schulmanager Online',
    subtitle: 'iCal-Kalender-URL',
    requiresUrl: true,
    defaultLabel: 'Schulmanager Online',
    placeholder: 'https://login.schulmanager-online.de/ical/calendar/...',
    steps: [
      'Im Schulmanager Online anmelden und im Menü „Termine“ bzw. „Kalender“ öffnen.',
      'Ganz unten „Kalender exportieren“ → „Kalender abonnieren“ wählen und den iCal-Link kopieren.',
    ],
  },
  {
    id: 'webuntis',
    name: 'WebUntis / Untis Mobile',
    subtitle: 'iCal-Kalender-URL',
    requiresUrl: true,
    defaultLabel: 'WebUntis Prüfungen',
    placeholder: 'https://...webuntis.com/WebUntis/ical?... oder webcal://...',
    steps: [
      'In WebUntis den Bereich „Stundenplan“ oder „Prüfungen“ öffnen.',
      'Über das Export-/Kalender-Symbol „iCal-Export“ auswählen und die angezeigte .ics-URL kopieren.',
    ],
  },
  {
    id: 'elternportal',
    name: 'Eltern-Portal',
    subtitle: 'iCal-Kalender-URL',
    requiresUrl: true,
    defaultLabel: 'Eltern-Portal Termine',
    placeholder: 'https://...eltern-portal.org/ical/...',
    steps: [
      'Im Eltern-Portal den Menüpunkt „Termine“ bzw. „Schulaufgaben“ öffnen.',
      'Auf „Kalender abonnieren“ (.ics) klicken und die persönliche Kalender-URL kopieren.',
    ],
  },
  {
    id: 'other_ics',
    name: 'DieSchulApp / EduPage / IServ',
    subtitle: 'Sonstige .ics-URL',
    requiresUrl: true,
    defaultLabel: 'Schulkalender (.ics)',
    placeholder: 'https://.../kalender.ics oder webcal://...',
    steps: [
      'Im jeweiligen Schulportal die Termin- oder Kalenderansicht öffnen.',
      'Die Funktion „Kalender abonnieren“ bzw. „iCal / .ics-Export“ wählen und die URL kopieren.',
    ],
  },
  {
    id: 'none',
    name: 'Ohne Portal-Anbindung starten',
    subtitle: 'Nur manuelle Notenverwaltung',
    requiresUrl: false,
    defaultLabel: '',
    placeholder: '',
    steps: [
      'Keine externe Kalender-URL erforderlich — du startest direkt mit der Noten- und Fächerverwaltung.',
      'Termine und Prüfungen lassen sich jederzeit manuell eintragen oder später unter „Kalender & Daten-Import“ ergänzen.',
    ],
  },
];

export function getPortalOption(id?: PortalId): PortalOption {
  return PORTAL_OPTIONS.find((p) => p.id === id) || PORTAL_OPTIONS[0];
}

export interface ProxyIcalResponse {
  ok: boolean;
  cached?: boolean;
  count: number;
  upcomingCount: number;
  examCount: number;
  latestEventDate: string | null;
  outdatedWarning: boolean;
  outdatedMessage?: string;
  events: Array<{
    uid: string;
    title: string;
    description: string;
    location: string;
    start_date: string;
    end_date: string | null;
    all_day: number;
    is_exam: number;
    subject_hint: string;
  }>;
  error?: string;
}

export async function fetchIcalViaProxy(
  url: string,
  category = 'Gesamt',
  refresh = false
): Promise<ProxyIcalResponse> {
  const params = new URLSearchParams({
    url: url.trim(),
    category,
  });
  if (refresh) params.set('refresh', '1');
  return api<ProxyIcalResponse>(`/ical-proxy?${params.toString()}`);
}

export async function fetchAndMergeProfileFeeds(
  feeds: ProfileCalendarFeed[],
  refresh = false
): Promise<{
  events: CalendarEvent[];
  outdatedMessages: string[];
  errors: string[];
}> {
  if (!feeds || feeds.length === 0) {
    return { events: [], outdatedMessages: [], errors: [] };
  }

  const results = await Promise.allSettled(
    feeds.map(async (f, idx) => {
      const res = await fetchIcalViaProxy(f.url, f.category || 'Gesamt', refresh);
      return { feed: f, idx, res };
    })
  );

  const merged: CalendarEvent[] = [];
  const seenKeys = new Set<string>();
  const outdatedMessages: string[] = [];
  const errors: string[] = [];
  let syntheticId = -1;

  for (const r of results) {
    if (r.status === 'rejected') {
      errors.push(r.reason instanceof Error ? r.reason.message : 'Kalender konnte nicht geladen werden.');
      continue;
    }
    const { feed, idx, res } = r.value;
    if (!res.ok) {
      errors.push(`${feed.label}: ${res.error || 'Fehler beim Abruf'}`);
      continue;
    }
    if (res.outdatedWarning && res.outdatedMessage) {
      outdatedMessages.push(`${feed.label}: ${res.outdatedMessage}`);
    }
    for (const ev of res.events) {
      const dedupeKey = `${ev.start_date.slice(0, 10)}::${ev.title.trim().toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      merged.push({
        id: syntheticId--,
        feed_id: -(idx + 1),
        uid: ev.uid,
        title: ev.title,
        description: ev.description,
        location: ev.location,
        start_date: ev.start_date,
        end_date: ev.end_date,
        all_day: ev.all_day,
        category: feed.category || 'Gesamt',
        color: ev.is_exam ? '#e11d48' : feed.color || '#0ea5e9',
        is_exam: ev.is_exam,
        subject_hint: ev.subject_hint,
        has_grade: 0,
      });
    }
  }

  merged.sort((a, b) => a.start_date.localeCompare(b.start_date));
  return { events: merged, outdatedMessages, errors };
}
