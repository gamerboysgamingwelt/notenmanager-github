import { Subject } from '../types';

export type ExamKind = 'Schulaufgabe' | 'Kurzarbeit' | 'Stegreifaufgabe/Ex' | 'Mündlich';

export const EXAM_KIND_OPTIONS: ExamKind[] = [
  'Schulaufgabe',
  'Kurzarbeit',
  'Stegreifaufgabe/Ex',
  'Mündlich',
];

export interface ParsedSchulmanagerExam {
  id: string;
  rawSubject: string;
  subjectHint: string;
  date: string; // YYYY-MM-DD
  lesson: string; // e.g. "4. Stunde" or "6,5. Stunde"
  examType: ExamKind;
  selected: boolean;
}

const SUBJECT_ALIASES: Array<{ short: string; names: string[] }> = [
  { short: 'D', names: ['deutsch'] },
  { short: 'E', names: ['englisch'] },
  { short: 'M', names: ['mathe', 'mathematik'] },
  { short: 'Ph', names: ['physik'] },
  { short: 'C', names: ['chemie'] },
  { short: 'B', names: ['biologie', 'bio'] },
  { short: 'G', names: ['geschichte'] },
  { short: 'PuG', names: ['politik und gesellschaft', 'politik', 'sozialkunde', 'pug'] },
  { short: 'Geo', names: ['geographie', 'geografie', 'erdkunde'] },
  { short: 'IT', names: ['informationstechnologie', 'informatik', 'it'] },
  { short: 'BwR', names: ['bwr', 'betriebswirtschaftslehre', 'rechnungswesen', 'betriebswirtschaft'] },
  { short: 'WR', names: ['wirtschaft und recht', 'wirtschaft', 'wr'] },
  { short: 'F', names: ['französisch', 'franzoesisch'] },
  { short: 'Ku', names: ['kunst', 'kunsterziehung'] },
  { short: 'Mu', names: ['musik'] },
  { short: 'We', names: ['werken'] },
  { short: 'Sm', names: ['sport', 'sport männlich', 'sport weiblich'] },
  { short: 'Ev', names: ['evangelische religionslehre', 'evangelisch', 'religion evangelisch'] },
  { short: 'K', names: ['katholische religionslehre', 'katholisch', 'religion katholisch'] },
  { short: 'Eth', names: ['ethik'] },
  { short: 'EG', names: ['ernährung und gesundheit', 'haushalt und ernährung', 'ernährung'] },
  { short: 'Soz', names: ['sozialwesen'] },
];

/**
 * Ergänzt zu TT.MM. automatisch das passende Jahr im bayerischen Schuljahr (Sept–Juli).
 */
export function resolveSchoolYearDate(
  day: number,
  month: number,
  explicitYear?: number,
  refDate: Date = new Date()
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (explicitYear) {
    const fullYear = explicitYear < 100 ? 2000 + explicitYear : explicitYear;
    return `${fullYear}-${pad(month)}-${pad(day)}`;
  }

  const refYear = refDate.getFullYear();
  const refMonth = refDate.getMonth() + 1; // 1..12

  // Aktuelles bayerisches Schuljahr: Sept (9) .. Juli (7)
  const schoolYearStart = refMonth >= 9 ? refYear : refYear - 1;
  let year = month >= 9 ? schoolYearStart : schoolYearStart + 1;

  // Falls wir z. B. im Juli sind und ein Termin für September eingetragen wird
  const candidate = new Date(year, month - 1, day);
  const diffDays = (candidate.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays < -180) {
    year += 1;
  }

  return `${year}-${pad(month)}-${pad(day)}`;
}

export function matchSubjectToUser(rawSubject: string, subjects: Subject[]): string {
  const clean = rawSubject.trim();
  const lower = clean.toLowerCase();
  if (!clean) return '';

  // 1. Direkter Treffer in den eigenen Fächern (Kürzel oder voller Name)
  for (const s of subjects) {
    if (s.short_name.toLowerCase() === lower || s.full_name.toLowerCase() === lower) {
      return s.short_name;
    }
  }

  // 2. Teilstring-Treffer in den eigenen Fächern
  for (const s of subjects) {
    const fn = s.full_name.toLowerCase();
    if (fn.includes(lower) || lower.includes(fn)) {
      return s.short_name;
    }
  }

  // 3. Über bayerische Fach-Aliase auflösen und mit eigenen Fächern abgleichen
  for (const alias of SUBJECT_ALIASES) {
    if (alias.names.some((n) => lower === n || lower.includes(n))) {
      const userMatch = subjects.find(
        (s) =>
          s.short_name.toLowerCase() === alias.short.toLowerCase() ||
          alias.names.some((n) => s.full_name.toLowerCase().includes(n))
      );
      return userMatch ? userMatch.short_name : alias.short;
    }
  }

  return clean.slice(0, 20);
}

/**
 * Parst Zeilen im Format der Schulmanager-Klassenarbeiten-Kachel:
 *   "Werken  Do., 10.12., 4. Stunde"
 *   "Physik  Fr., 11.12., 4. Stunde"
 *   "Politik und Gesellschaft  Di., 15.12., 6,5. Stunde"
 *   "Englisch  Mi., 16.12."
 */
export function parseSchulmanagerExamText(
  text: string,
  subjects: Subject[],
  refDate: Date = new Date()
): ParsedSchulmanagerExam[] {
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Wenn OCR Fachname und Datum auf zwei aufeinanderfolgende Zeilen trennt, zusammenführen
  const mergedLines: string[] = [];
  const dateOnlyStartRe = /^(?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?,?\s*)?\d{1,2}\.\d{1,2}\./i;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (dateOnlyStartRe.test(line) && mergedLines.length > 0 && !/\d{1,2}\.\d{1,2}\./.test(mergedLines[mergedLines.length - 1])) {
      mergedLines[mergedLines.length - 1] = `${mergedLines[mergedLines.length - 1]} ${line}`;
    } else {
      mergedLines.push(line);
    }
  }

  // Hauptmuster: <Fach> [Wochentag.,] <TT>.<MM>.[JJJJ][, <Stunde>]
  const rowRe =
    /^(.+?)\s+(?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?,?\s*)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?:[,\s]+(\d+(?:[.,]\d+)?\.?\s*(?:Stunde|Std\.?)))?/i;

  const results: ParsedSchulmanagerExam[] = [];
  const seen = new Set<string>();

  for (let idx = 0; idx < mergedLines.length; idx++) {
    const line = mergedLines[idx];
    const m = line.match(rowRe);
    if (!m) continue;

    const rawSubject = m[1].replace(/[|:•·\-–]+$/g, '').trim();
    const day = parseInt(m[2], 10);
    const month = parseInt(m[3], 10);
    const explicitYear = m[4] ? parseInt(m[4], 10) : undefined;
    const rawLesson = m[5] ? m[5].trim() : '';

    if (!rawSubject || day < 1 || day > 31 || month < 1 || month > 12) continue;

    const date = resolveSchoolYearDate(day, month, explicitYear, refDate);
    const subjectHint = matchSubjectToUser(rawSubject, subjects);
    const lesson = rawLesson.replace(/Std\.?$/i, 'Stunde');

    const dedupeKey = `${date}|${subjectHint.toLowerCase()}|${lesson.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    // Optional Prüfungsart aus der Zeile ableiten, Standard: Schulaufgabe
    let examType: ExamKind = 'Schulaufgabe';
    if (/kurzarbeit|\bka\b/i.test(line)) examType = 'Kurzarbeit';
    else if (/stegreif|\bex\b/i.test(line)) examType = 'Stegreifaufgabe/Ex';
    else if (/mündlich|muendlich|referat/i.test(line)) examType = 'Mündlich';

    results.push({
      id: `sm-${Date.now()}-${idx}`,
      rawSubject,
      subjectHint,
      date,
      lesson,
      examType,
      selected: true,
    });
  }

  return results;
}
