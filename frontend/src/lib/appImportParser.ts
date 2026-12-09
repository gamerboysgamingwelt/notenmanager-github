import { GradingScale, Subject } from '../types';
import { matchSubjectToUser } from './schulmanagerParser';

export interface ImportedGradeRow {
  id: string;
  subjectName: string;
  subjectShort: string;
  value: number;
  type: string;
  weight: number;
  date: string;
  note: string;
  selected: boolean;
}

export interface CsvParsePreview {
  delimiter: ';' | ',';
  headers: string[];
  rows: string[][];
  mapping: {
    subject: number;
    value: number;
    type: number;
    date: number;
    note: number;
  };
}

export function normalizeGradeNumber(raw: string, scale: GradingScale): number | null {
  const cleaned = raw.trim().replace(',', '.').replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  if (Number.isNaN(n)) return null;
  if (scale === '0-15') {
    if (n >= 0 && n <= 15) return Math.round(n);
    return null;
  }
  if (n >= 1 && n <= 6) return Math.round(n * 100) / 100;
  return null;
}

export function inferGradeTypeAndWeight(raw: string): { type: string; weight: number } {
  const s = raw.trim().toLowerCase();
  if (!s) return { type: 'Schulaufgabe', weight: 2 };
  if (/schulaufgabe|\bsa\b|klausur|klassenarbeit|groß|gross|2x|2×|^2$/.test(s)) {
    return { type: 'Schulaufgabe', weight: 2 };
  }
  if (/kurzarbeit|\bka\b/.test(s)) {
    return { type: 'Kurzarbeit', weight: 1 };
  }
  if (/stegreif|\bex\b/.test(s)) {
    return { type: 'Stegreifaufgabe', weight: 1 };
  }
  if (/mündlich|muendlich|abfrage|referat|mitarbeit/.test(s)) {
    return { type: 'Mündlich', weight: 1 };
  }
  if (/klein|1x|1×|^1$/.test(s)) {
    return { type: 'Stegreifaufgabe', weight: 1 };
  }
  return { type: raw.trim().slice(0, 24), weight: 1 };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function inspectCsvText(text: string): CsvParsePreview {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return {
      delimiter: ';',
      headers: [],
      rows: [],
      mapping: { subject: 0, value: 1, type: -1, date: -1, note: -1 },
    };
  }

  const first = lines[0];
  const semiCount = (first.match(/;/g) || []).length;
  const commaCount = (first.match(/,/g) || []).length;
  const delimiter: ';' | ',' = semiCount >= commaCount ? ';' : ',';

  const parsedAll = lines.map((l) => splitCsvLine(l, delimiter));
  const firstRowLower = parsedAll[0].map((c) => c.toLowerCase());
  const looksLikeHeader = firstRowLower.some((c) =>
    /fach|subject|note|grade|punkt|datum|date|art|typ|gewicht|notiz|kommentar/.test(c)
  );

  const headers = looksLikeHeader
    ? parsedAll[0]
    : parsedAll[0].map((_, i) => `Spalte ${i + 1}`);
  const rows = looksLikeHeader ? parsedAll.slice(1) : parsedAll;

  const findCol = (re: RegExp, fallback: number) => {
    const idx = headers.findIndex((h) => re.test(h.toLowerCase()));
    return idx >= 0 ? idx : fallback;
  };

  return {
    delimiter,
    headers,
    rows,
    mapping: {
      subject: findCol(/fach|subject|kurs|course/, 0),
      value: findCol(/note|grade|punkt|wert|score/, headers.length > 1 ? 1 : 0),
      type: findCol(/art|typ|gewicht|weight|kategorie|category/, headers.length > 2 ? 2 : -1),
      date: findCol(/datum|date|tag/, -1),
      note: findCol(/notiz|kommentar|bemerkung|note_text|titel|beschreibung/, -1),
    },
  };
}

function normalizeDateString(raw: string): string {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) {
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${mo}-${d}`;
  }
  return new Date().toISOString().slice(0, 10);
}

export function buildRowsFromCsv(
  preview: CsvParsePreview,
  subjects: Subject[],
  scale: GradingScale
): ImportedGradeRow[] {
  const out: ImportedGradeRow[] = [];
  const today = new Date().toISOString().slice(0, 10);

  preview.rows.forEach((cols, idx) => {
    const rawSubj = (cols[preview.mapping.subject] || '').trim();
    const rawVal = (cols[preview.mapping.value] || '').trim();
    if (!rawSubj || !rawVal) return;

    const val = normalizeGradeNumber(rawVal, scale);
    if (val === null) return;

    const rawType = preview.mapping.type >= 0 ? cols[preview.mapping.type] || '' : '';
    const { type, weight } = inferGradeTypeAndWeight(rawType);
    const date = preview.mapping.date >= 0 && cols[preview.mapping.date]
      ? normalizeDateString(cols[preview.mapping.date])
      : today;
    const note = preview.mapping.note >= 0 ? (cols[preview.mapping.note] || '').trim() : '';
    const short = matchSubjectToUser(rawSubj, subjects) || rawSubj.slice(0, 8);

    out.push({
      id: `csv-${idx}-${Date.now()}`,
      subjectName: rawSubj,
      subjectShort: short,
      value: val,
      type,
      weight,
      date,
      note,
      selected: true,
    });
  });

  return out;
}

export function parseJsonBackupGrades(
  jsonText: string,
  subjects: Subject[],
  scale: GradingScale
): ImportedGradeRow[] {
  const parsed = JSON.parse(jsonText);
  const today = new Date().toISOString().slice(0, 10);
  const out: ImportedGradeRow[] = [];

  // Format A: Eigenes Notenmanager-Backup { subjects: [...], grades: [...] }
  if (Array.isArray(parsed?.subjects) && Array.isArray(parsed?.grades)) {
    const subjMap = new Map<number | string, { full: string; short: string }>();
    for (const s of parsed.subjects) {
      subjMap.set(s.id, {
        full: String(s.full_name || s.name || s.short_name || 'Fach'),
        short: String(s.short_name || s.full_name || 'F').slice(0, 12),
      });
    }
    parsed.grades.forEach((g: Record<string, unknown>, idx: number) => {
      const info = subjMap.get(g.subject_id as number | string) || { full: 'Fach', short: 'F' };
      const val = normalizeGradeNumber(String(g.value ?? ''), scale);
      if (val === null) return;
      out.push({
        id: `json-${idx}-${Date.now()}`,
        subjectName: info.full,
        subjectShort: matchSubjectToUser(info.full, subjects) || info.short,
        value: val,
        type: String(g.type || 'Schulaufgabe'),
        weight: Number(g.weight) || 1,
        date: typeof g.date === 'string' && g.date ? normalizeDateString(g.date) : today,
        note: String(g.note || ''),
        selected: true,
      });
    });
    return out;
  }

  // Format B: Flaches Array [{ subject/fach, grade/note, type/art, weight, date, note }]
  if (Array.isArray(parsed)) {
    parsed.forEach((item: Record<string, unknown>, idx: number) => {
      const rawSubj = String(item.subject || item.fach || item.subjectName || '').trim();
      const val = normalizeGradeNumber(String(item.grade ?? item.note ?? item.value ?? ''), scale);
      if (!rawSubj || val === null) return;
      const { type, weight } = inferGradeTypeAndWeight(String(item.type || item.art || ''));
      out.push({
        id: `json-arr-${idx}-${Date.now()}`,
        subjectName: rawSubj,
        subjectShort: matchSubjectToUser(rawSubj, subjects) || rawSubj.slice(0, 8),
        value: val,
        type,
        weight: Number(item.weight) || weight,
        date: typeof item.date === 'string' && item.date ? normalizeDateString(item.date) : today,
        note: String(item.comment || item.notiz || ''),
        selected: true,
      });
    });
  }

  return out;
}

/**
 * Parst Freitext / OCR-Text aus anderen Noten-Apps, z. B.:
 *   "Mathematik: 2, 3, 2"
 *   "Deutsch – SA: 3 | Ex: 2, 1"
 *   "Mathe: SA 2, Ex 1, Mündlich 2"
 */
export function parseFreeformGradesText(
  text: string,
  subjects: Subject[],
  scale: GradingScale
): ImportedGradeRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const today = new Date().toISOString().slice(0, 10);
  const out: ImportedGradeRow[] = [];

  lines.forEach((line, lineIdx) => {
    // Trenne Fachname vom Rest über ":", "–", "—" oder Tab/mehrere Leerzeichen
    const splitMatch = line.match(/^([^:–—|]{2,40}?)\s*[:–—]\s*(.+)$/);
    if (!splitMatch) return;

    const rawSubj = splitMatch[1].trim();
    const rest = splitMatch[2].trim();
    const short = matchSubjectToUser(rawSubj, subjects) || rawSubj.slice(0, 8);

    // Zerlege den Rest in Segmente (z. B. durch "|" oder ",")
    let currentType = 'Schulaufgabe';
    let currentWeight = 2;

    const tokens = rest.split(/[|,;]+/).map((t) => t.trim()).filter(Boolean);
    tokens.forEach((tok, tokIdx) => {
      // Prüfe ob ein Typ-Präfix enthalten ist (z. B. "SA: 3", "Ex 2", "Mündlich 1")
      const typePrefix = tok.match(
        /^(SA|Schulaufgabe|KA|Kurzarbeit|Ex|Stegreifaufgabe|Mündlich|Muendlich|Referat|Test|Klausur)\s*[:\-]?\s*(.*)$/i
      );
      let numPart = tok;
      if (typePrefix) {
        const inferred = inferGradeTypeAndWeight(typePrefix[1]);
        currentType = inferred.type;
        currentWeight = inferred.weight;
        numPart = typePrefix[2] || '';
      }

      // Finde alle Zahlen im Token
      const numMatches = numPart.match(/\d+(?:[.,]\d+)?/g) || [];
      numMatches.forEach((rawNum, nIdx) => {
        const val = normalizeGradeNumber(rawNum, scale);
        if (val === null) return;
        out.push({
          id: `txt-${lineIdx}-${tokIdx}-${nIdx}-${Date.now()}`,
          subjectName: rawSubj,
          subjectShort: short,
          value: val,
          type: currentType,
          weight: currentWeight,
          date: today,
          note: '',
          selected: true,
        });
      });
    });
  });

  return out;
}
