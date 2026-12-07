import { Grade, GradeType, Subject } from '../types';

export const GRADE_TYPES: Array<{ type: GradeType; defaultWeight: number; short: string }> = [
  { type: 'Schulaufgabe', defaultWeight: 2, short: 'SA' },
  { type: 'Kurzarbeit', defaultWeight: 1, short: 'KA' },
  { type: 'Stegreifaufgabe (Ex)', defaultWeight: 1, short: 'EX' },
  { type: 'Abfrage / Mündlich', defaultWeight: 1, short: 'MÜ' },
  { type: 'Speaking Test', defaultWeight: 1, short: 'SPK' },
  { type: 'Vokabeltest', defaultWeight: 1, short: 'VOK' },
  { type: 'Hörverstehen', defaultWeight: 1, short: 'HÖR' },
  { type: 'Diktat / Aufsatz', defaultWeight: 1, short: 'DIK' },
  { type: 'Referat', defaultWeight: 1, short: 'REF' },
  { type: 'Projekt / Präsentation', defaultWeight: 1, short: 'PRJ' },
  { type: 'Praktisches Werkstück', defaultWeight: 1, short: 'PRK' },
  { type: 'Hausaufgabe', defaultWeight: 1, short: 'HA' },
  { type: 'Mitarbeit / Praktisch', defaultWeight: 1, short: 'MP' },
  { type: 'Abschlussprüfung', defaultWeight: 2, short: 'AP' },
];

export const BAVARIAN_SUBJECT_PRESETS: Array<{
  short_name: string;
  full_name: string;
  is_promotion_subject: boolean;
}> = [
  { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: true },
  { short_name: 'E', full_name: 'Englisch', is_promotion_subject: true },
  { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: true },
  { short_name: 'Ph', full_name: 'Physik', is_promotion_subject: true },
  { short_name: 'C', full_name: 'Chemie', is_promotion_subject: true },
  { short_name: 'B', full_name: 'Biologie', is_promotion_subject: true },
  { short_name: 'G', full_name: 'Geschichte', is_promotion_subject: true },
  { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: true },
  { short_name: 'Geo', full_name: 'Geographie', is_promotion_subject: true },
  { short_name: 'IT', full_name: 'Informationstechnologie', is_promotion_subject: true },
  { short_name: 'BwR', full_name: 'Betriebswirtschaftslehre / Rechnungswesen', is_promotion_subject: true },
  { short_name: 'WR', full_name: 'Wirtschaft und Recht', is_promotion_subject: true },
  { short_name: 'F', full_name: 'Französisch', is_promotion_subject: true },
  { short_name: 'Ev', full_name: 'Evangelische Religionslehre', is_promotion_subject: true },
  { short_name: 'Rk', full_name: 'Katholische Religionslehre', is_promotion_subject: true },
  { short_name: 'Eth', full_name: 'Ethik', is_promotion_subject: true },
  { short_name: 'Ku', full_name: 'Kunst', is_promotion_subject: true },
  { short_name: 'Mu', full_name: 'Musik', is_promotion_subject: true },
  { short_name: 'We', full_name: 'Werken', is_promotion_subject: true },
  { short_name: 'EG', full_name: 'Ernährung und Gesundheit', is_promotion_subject: true },
  { short_name: 'Soz', full_name: 'Sozialwesen', is_promotion_subject: true },
  { short_name: 'Sm', full_name: 'Sport (männlich)', is_promotion_subject: false },
  { short_name: 'Sw', full_name: 'Sport (weiblich)', is_promotion_subject: false },
  { short_name: 'Spn', full_name: 'Spanisch (Wahlfach)', is_promotion_subject: false },
  { short_name: 'Ts', full_name: 'Tschechisch (Wahlfach)', is_promotion_subject: false },
  { short_name: 'Rob', full_name: 'Robotik / Informatik (Wahlfach)', is_promotion_subject: false },
  { short_name: 'Th', full_name: 'Theater / Schulspiel (Wahlfach)', is_promotion_subject: false },
  { short_name: 'Chor', full_name: 'Chor / Schulband (Wahlfach)', is_promotion_subject: false },
  { short_name: 'SSD', full_name: 'Schulsanitätsdienst (Wahlfach)', is_promotion_subject: false },
];

export function calcSubjectAverage(grades: Grade[]): number | null {
  if (!grades.length) return null;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const g of grades) {
    weightedSum += g.value * g.weight;
    totalWeight += g.weight;
  }
  if (totalWeight === 0) return null;
  return weightedSum / totalWeight;
}

export function calcOverallAverage(
  subjects: Subject[],
  grades: Grade[],
  onlyPromotion: boolean
): number | null {
  const filtered = onlyPromotion
    ? subjects.filter((s) => Boolean(s.is_promotion_subject))
    : subjects;

  const avgs: number[] = [];
  for (const s of filtered) {
    const subGrades = grades.filter((g) => g.subject_id === s.id);
    const avg = calcSubjectAverage(subGrades);
    if (avg !== null) avgs.push(avg);
  }
  if (!avgs.length) return null;
  return avgs.reduce((a, b) => a + b, 0) / avgs.length;
}

export function formatAvg(val: number | null): string {
  if (val === null) return '–';
  return val.toFixed(2).replace('.', ',');
}

export function getGradeColorClass(val: number): string {
  if (val <= 1.5) return 'grade-1';
  if (val <= 2.5) return 'grade-2';
  if (val <= 3.5) return 'grade-3';
  if (val <= 4.5) return 'grade-4';
  if (val <= 5.5) return 'grade-5';
  return 'grade-6';
}

export function getGradeShortLabel(type: GradeType): string {
  return GRADE_TYPES.find((t) => t.type === type)?.short || type.slice(0, 2).toUpperCase();
}

export function buildTextExport(
  ownerName: string,
  schoolClass: string,
  schoolYear: string,
  subjects: Subject[],
  grades: Grade[]
): string {
  const lines: string[] = [];
  lines.push(`REALSCHUL-NOTENMANAGER — ${ownerName}${schoolClass ? ` (${schoolClass})` : ''} | ${schoolYear}`);
  lines.push('='.repeat(60));
  for (const s of subjects) {
    const subGrades = grades.filter((g) => g.subject_id === s.id);
    const avg = calcSubjectAverage(subGrades);
    const promo = s.is_promotion_subject ? '[X]' : '[ ]';
    const gradeStr = subGrades
      .map((g) => `${g.value}(${getGradeShortLabel(g.type)}×${g.weight})`)
      .join(', ');
    lines.push(
      `${promo} ${s.short_name.padEnd(4)} ${s.full_name.padEnd(26)} Ø ${formatAvg(avg).padStart(5)} | ${gradeStr || 'keine Noten'}`
    );
  }
  lines.push('-'.repeat(60));
  lines.push(`Gesamtschnitt (Vorrückungsfächer): Ø ${formatAvg(calcOverallAverage(subjects, grades, true))}`);
  lines.push(`Gesamtschnitt (Alle Fächer):       Ø ${formatAvg(calcOverallAverage(subjects, grades, false))}`);
  return lines.join('\n');
}
