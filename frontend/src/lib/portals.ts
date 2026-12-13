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
    subtitle: 'iCal-Link oder Screenshot/Text',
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
    subtitle: 'iCal-Export (.ics / webcal)',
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
    subtitle: 'Schulaufgaben & Termine (.ics)',
    requiresUrl: true,
    defaultLabel: 'Eltern-Portal Termine',
    placeholder: 'https://...eltern-portal.org/ical/...',
    steps: [
      'Im Eltern-Portal den Menüpunkt „Termine“ bzw. „Schulaufgaben“ öffnen.',
      'Auf „Kalender abonnieren“ (.ics) klicken und die persönliche Kalender-URL kopieren.',
    ],
  },
  {
    id: 'mebis_bycs',
    name: 'bycs / mebis',
    subtitle: 'BayernCloud Schule Kalender',
    requiresUrl: true,
    defaultLabel: 'bycs / mebis Termine',
    placeholder: 'https://.../calendar/export_execute.php?... (.ics)',
    steps: [
      'In bycs / mebis den Kalender öffnen und unten auf „Kalender exportieren“ klicken.',
      'Den persönlichen iCal-Link für „Alle Termine“ oder „Kurstermine“ erzeugen und hier einfügen.',
    ],
  },
  {
    id: 'iserv_edupage',
    name: 'IServ / EduPage / DieSchulApp',
    subtitle: 'Schul- & Klassenkalender',
    requiresUrl: true,
    defaultLabel: 'Schulportal-Kalender',
    placeholder: 'https://.../ical/... oder webcal://...',
    steps: [
      'Im jeweiligen Schulportal (IServ, EduPage, DieSchulApp, Infoportal) die Termin- oder Kalenderansicht öffnen.',
      '„Kalender abonnieren“ oder „iCal / .ics-Export“ wählen und die Link-Adresse kopieren.',
    ],
  },
  {
    id: 'personal_cal',
    name: 'Google / Apple / Outlook Kalender',
    subtitle: 'Eigener Prüfungskalender (.ics)',
    requiresUrl: true,
    defaultLabel: 'Mein Prüfungskalender',
    placeholder: 'https://calendar.google.com/calendar/ical/.../basic.ics',
    steps: [
      'In Google Kalender, Apple iCloud oder Outlook die Kalender-Einstellungen öffnen.',
      'Die geheime/öffentliche iCal-Adresse (.ics) kopieren — so landen auch eigene Prüfungseinträge direkt hier.',
    ],
  },
  {
    id: 'other_ics',
    name: 'Beliebiger anderer Kalender (.ics)',
    subtitle: 'Jeder Standard-iCal-Feed',
    requiresUrl: true,
    defaultLabel: 'Schulkalender (.ics)',
    placeholder: 'https://.../kalender.ics oder webcal://...',
    steps: [
      'Beliebige Schul-, Vereins- oder Klassenkalender-URL im .ics- oder webcal://-Format bereithalten.',
      'Link hier einfügen — wir erkennen Schulaufgaben, Kurzarbeiten und Exen automatisch.',
    ],
  },
  {
    id: 'none',
    name: 'Ganz ohne Portal starten',
    subtitle: 'Lokal, per CSV oder manuell',
    requiresUrl: false,
    defaultLabel: '',
    placeholder: '',
    steps: [
      'Keine Kalender-URL nötig — du kannst Noten und Prüfungen einfach direkt hier eintragen.',
      'Oder importiere jederzeit per Screenshot, Text, Excel/CSV oder JSON aus jeder anderen App.',
    ],
  },
];

export function getPortalOption(id?: PortalId): PortalOption {
  return PORTAL_OPTIONS.find((p) => p.id === id) || PORTAL_OPTIONS[0];
}

export interface HolidayEntry {
  name: string;
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  rangeLabel: string;
}

export const BAVARIA_HOLIDAYS: HolidayEntry[] = [
  { name: 'Herbstferien', start: '2026-11-02', end: '2026-11-06', rangeLabel: '02.11.2026 – 06.11.2026' },
  { name: 'Buß- und Bettag', start: '2026-11-18', end: '2026-11-18', rangeLabel: '18.11.2026 (unterrichtsfrei)' },
  { name: 'Weihnachtsferien', start: '2026-12-24', end: '2027-01-08', rangeLabel: '24.12.2026 – 08.01.2027' },
  { name: 'Frühjahrsferien (Fasching)', start: '2027-02-08', end: '2027-02-12', rangeLabel: '08.02.2027 – 12.02.2027' },
  { name: 'Osterferien', start: '2027-03-22', end: '2027-04-02', rangeLabel: '22.03.2027 – 02.04.2027' },
  { name: 'Pfingstferien', start: '2027-05-18', end: '2027-05-28', rangeLabel: '18.05.2027 – 28.05.2027' },
  { name: 'Sommerferien', start: '2027-08-02', end: '2027-09-13', rangeLabel: '02.08.2027 – 13.09.2027' },
];

export function getNextBavariaHoliday(refDate: Date = new Date()): {
  holiday: HolidayEntry;
  daysUntil: number;
  isOngoing: boolean;
} | null {
  const today = new Date(refDate);
  today.setHours(0, 0, 0, 0);

  for (const h of BAVARIA_HOLIDAYS) {
    const start = new Date(`${h.start}T00:00:00`);
    const end = new Date(`${h.end}T23:59:59`);
    if (today >= start && today <= end) {
      return { holiday: h, daysUntil: 0, isOngoing: true };
    }
    if (start > today) {
      const daysUntil = Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return { holiday: h, daysUntil, isOngoing: false };
    }
  }
  return null;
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
