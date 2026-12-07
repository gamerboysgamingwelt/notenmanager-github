import { Grade, GradingScale, SchoolProfile, SchoolTypeId, Subject } from '../types';

export interface SchoolTypeConfig {
  id: SchoolTypeId;
  name: string;
  shortName: string;
  regulation: string;
  defaultScale: GradingScale;
  allowScaleChoice?: boolean;
  bigLabel: string;
  smallLabel: string;
  branches: string[];
  examModeLabel: string;
  description: string;
}

export const SCHOOL_TYPES: Record<SchoolTypeId, SchoolTypeConfig> = {
  realschule: {
    id: 'realschule',
    name: 'Realschule (Bayern)',
    shortName: 'Realschule',
    regulation: 'RSO',
    defaultScale: '1-6',
    bigLabel: 'Schulaufgaben (2×)',
    smallLabel: 'Kleine LN (1×)',
    branches: ['Zweig I (M / Ph / C / IT)', 'Zweig II (BwR / WR)', 'Zweig IIIa (Französisch)', 'Zweig IIIb (We / Ku / EG / Soz)'],
    examModeLabel: 'Abschlussprüfung (10. Kl.)',
    description: 'Noten 1–6, Wahlpflichtfächergruppen I–IIIb, 2:1-Gewichtung & RSO-Vorrückung.',
  },
  gymnasium_mittel: {
    id: 'gymnasium_mittel',
    name: 'Gymnasium – Mittelstufe',
    shortName: 'Gymnasium',
    regulation: 'GSO',
    defaultScale: '1-6',
    bigLabel: 'Schulaufgaben (2×)',
    smallLabel: 'Kleine LN (1×)',
    branches: ['NTG', 'SG', 'WSG', 'MuG'],
    examModeLabel: 'Vorrückungs-Check (GSO)',
    description: 'Noten 1–6, Zweige NTG/SG/WSG/MuG, 2:1-Gewichtung & GSO-Versetzung.',
  },
  gymnasium_ober: {
    id: 'gymnasium_ober',
    name: 'Gymnasium – Oberstufe (Q12/Q13)',
    shortName: 'Oberstufe Q12/Q13',
    regulation: 'GSO Oberstufe',
    defaultScale: '0-15',
    bigLabel: 'Klausuren',
    smallLabel: 'Kleine LN',
    branches: ['Q12', 'Q13'],
    examModeLabel: 'Abitur-Prognose (1,0–4,0)',
    description: '0–15 Notenpunkte, Unterpunktungs-Check (< 5 Pkt.) & Abitur-Schnitt-Umrechnung.',
  },
  fos_bos: {
    id: 'fos_bos',
    name: 'FOS / BOS (Bayern)',
    shortName: 'FOS / BOS',
    regulation: 'FOBOSO',
    defaultScale: '0-15',
    bigLabel: 'Schulaufgaben',
    smallLabel: 'KA / Ex / Mdl.',
    branches: ['Technik', 'Wirtschaft', 'Sozialwesen', 'Gestaltung', 'Agrar / Bio / Umwelt'],
    examModeLabel: 'Fachabitur / Abitur-Prognose',
    description: '0–15 Notenpunkte, Vorklasse / 11.–13. Kl., FOBOSO-Unterpunktungs-Warnung.',
  },
  mittelschule: {
    id: 'mittelschule',
    name: 'Mittelschule (Bayern)',
    shortName: 'Mittelschule',
    regulation: 'MSO',
    defaultScale: '1-6',
    bigLabel: 'Proben / Arbeiten (2×)',
    smallLabel: 'Kleine LN (1×)',
    branches: ['Regelklasse', 'M-Zug'],
    examModeLabel: 'Quali / Mittlere Reife',
    description: 'Noten 1–6, Regelklasse & M-Zug, Quali- und Mittlere-Reife-Check.',
  },
  grundschule: {
    id: 'grundschule',
    name: 'Grundschule (Bayern)',
    shortName: 'Grundschule',
    regulation: 'GrSO',
    defaultScale: '1-6',
    bigLabel: 'Probearbeiten',
    smallLabel: 'Kleine LN',
    branches: ['2. Klasse', '3. Klasse', '4. Klasse (Übertritt)'],
    examModeLabel: 'Übertritts-Schnitt (D / M / HSU)',
    description: 'Noten 1–6, Probearbeiten & Übertritts-Schnitt-Rechner (Gymnasium ≤ 2,33 / Realschule ≤ 2,66).',
  },
  berufsschule: {
    id: 'berufsschule',
    name: 'Berufsschule (Bayern)',
    shortName: 'Berufsschule',
    regulation: 'BSO',
    defaultScale: '1-6',
    bigLabel: 'Schulaufgaben / Klausuren',
    smallLabel: 'Kleine LN / Praxis',
    branches: ['Blockunterricht', 'Teilzeit'],
    examModeLabel: 'Abschlusszeugnis-Check',
    description: 'Noten 1–6, Lernfelder & allgemeinbildende Fächer mit freier Gewichtung.',
  },
  custom: {
    id: 'custom',
    name: 'Individuell / Frei konfigurierbar',
    shortName: 'Individuell',
    regulation: 'Frei',
    defaultScale: '1-6',
    allowScaleChoice: true,
    bigLabel: 'Große LN',
    smallLabel: 'Kleine LN',
    branches: ['Standard'],
    examModeLabel: 'Prüfungs-Modus',
    description: 'Freie Wahl zwischen Noten 1–6 oder 0–15 Punkten und eigenen Gewichtungen.',
  },
};

const PROFILES_KEY = 'notenmanager_profiles_v1';
const ACTIVE_PROFILE_KEY = 'notenmanager_active_profile_v1';

export function loadProfiles(): { profiles: SchoolProfile[]; activeId: string } {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SchoolProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const activeId = localStorage.getItem(ACTIVE_PROFILE_KEY) || parsed[0].id;
        return { profiles: parsed, activeId };
      }
    }
  } catch {
    // ignore corrupted storage
  }

  // Backward-compatible automatic migration to "Realschule (Standard)"
  const defaultProfile: SchoolProfile = {
    id: 'realschule-default',
    label: 'Realschule (Standard)',
    schoolType: 'realschule',
    gradingScale: '1-6',
    branch: 'Zweig I (Ph/We)',
    examMode: false,
  };
  localStorage.setItem(PROFILES_KEY, JSON.stringify([defaultProfile]));
  localStorage.setItem(ACTIVE_PROFILE_KEY, defaultProfile.id);
  return { profiles: [defaultProfile], activeId: defaultProfile.id };
}

export function saveProfiles(profiles: SchoolProfile[], activeId: string): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  localStorage.setItem(ACTIVE_PROFILE_KEY, activeId);
}

export function isBigGrade(grade: Grade): boolean {
  return grade.type === 'Schulaufgabe';
}

export function calcWeightedSubjectAverage(
  grades: Grade[],
  weightingMode: '2:1' | '1:1' = '2:1'
): number | null {
  if (!grades.length) return null;

  if (weightingMode === '1:1') {
    const sum = grades.reduce((acc, g) => acc + g.value * g.weight, 0);
    const totalW = grades.reduce((acc, g) => acc + g.weight, 0);
    return totalW > 0 ? sum / totalW : null;
  }

  // 2:1 mode (Große Leistungsnachweise vs Kleine Leistungsnachweise)
  const big = grades.filter(isBigGrade);
  const small = grades.filter((g) => !isBigGrade(g));

  if (big.length > 0 && small.length > 0) {
    const bigSum = big.reduce((acc, g) => acc + g.value * g.weight, 0);
    const bigW = big.reduce((acc, g) => acc + g.weight, 0);
    const smallSum = small.reduce((acc, g) => acc + g.value * g.weight, 0);
    const smallW = small.reduce((acc, g) => acc + g.weight, 0);
    const bigAvg = bigSum / bigW;
    const smallAvg = smallSum / smallW;
    return (bigAvg * 2 + smallAvg * 1) / 3;
  }

  const sum = grades.reduce((acc, g) => acc + g.value * g.weight, 0);
  const totalW = grades.reduce((acc, g) => acc + g.weight, 0);
  return totalW > 0 ? sum / totalW : null;
}

export function pointsToAbiGrade(points: number): number {
  const raw = (17 - points) / 3;
  return Math.max(1.0, Math.min(4.0, raw));
}

export function getScaleColorClass(val: number, scale: GradingScale): string {
  if (scale === '0-15') {
    if (val >= 10) return 'grade-good';
    if (val >= 5) return 'grade-mid';
    return 'grade-bad';
  }
  if (val <= 2.5) return 'grade-good';
  if (val <= 4.5) return 'grade-mid';
  return 'grade-bad';
}

export function getRoundedDisplay(val: number | null, scale: GradingScale): string {
  if (val === null) return '–';
  if (scale === '0-15') {
    return `${Math.min(15, Math.max(0, Math.round(val)))} P`;
  }
  return String(Math.min(6, Math.max(1, Math.round(val))));
}

export function getKippeInfo(
  val: number | null,
  scale: GradingScale
): { isKippe: boolean; hint: string } {
  if (val === null) return { isKippe: false, hint: '' };
  if (scale === '0-15') {
    const frac = val % 1;
    if (frac >= 0.45 && frac <= 0.55) {
      return {
        isKippe: true,
        hint: `Knapp an der Punktschwelle (${val.toFixed(2).replace('.', ',')} Pkt.)`,
      };
    }
    return { isKippe: false, hint: '' };
  }
  const frac = val % 1;
  if (frac >= 0.45 && frac <= 0.55) {
    const better = Math.floor(val);
    return {
      isKippe: true,
      hint: `Knapp an ,50 (pädagogisches Ermessen der Lehrkraft) — mit einer ${better} sicher auf ${better}`,
    };
  }
  return { isKippe: false, hint: '' };
}

export interface RegulationStatus {
  level: 'good' | 'warn' | 'bad';
  headline: string;
  detail: string;
}

export function evaluateRegulationStatus(
  schoolType: SchoolTypeId,
  scale: GradingScale,
  subjects: Subject[],
  grades: Grade[]
): RegulationStatus {
  const cfg = SCHOOL_TYPES[schoolType];
  const promoSubjects = subjects.filter((s) => Boolean(s.is_promotion_subject));
  const avgs = promoSubjects
    .map((s) => ({
      s,
      avg: calcWeightedSubjectAverage(
        grades.filter((g) => g.subject_id === s.id),
        s.weighting_mode || '2:1'
      ),
    }))
    .filter((x): x is { s: Subject; avg: number } => x.avg !== null);

  if (avgs.length === 0) {
    return {
      level: 'good',
      headline: `${cfg.regulation}-Status bereit`,
      detail: 'Trage erste Noten ein, um den automatischen Bestehens-Check zu starten.',
    };
  }

  if (scale === '0-15') {
    const deficits = avgs.filter((x) => Math.round(x.avg) < 5);
    const zeros = avgs.filter((x) => Math.round(x.avg) === 0);
    const meanPts = avgs.reduce((a, b) => a + b.avg, 0) / avgs.length;
    const abiGrade = pointsToAbiGrade(meanPts).toFixed(1).replace('.', ',');

    if (zeros.length > 0 || deficits.length >= 3) {
      return {
        level: 'bad',
        headline: `${cfg.regulation}: Unterpunktung kritisch (${deficits.length}× < 5 Pkt.)`,
        detail: `Prognose: Ø ${meanPts.toFixed(2).replace('.', ',')} Pkt. (ca. Note ${abiGrade}). ${zeros.length > 0 ? 'Achtung: 0 Punkte!' : 'Zu viele Defizite.'}`,
      };
    }
    if (deficits.length > 0) {
      return {
        level: 'warn',
        headline: `${cfg.regulation}: ${deficits.length} Unterpunktung(en) (< 5 Pkt.)`,
        detail: `Prognose: Ø ${meanPts.toFixed(2).replace('.', ',')} Pkt. (ca. Note ${abiGrade}).`,
      };
    }
    return {
      level: 'good',
      headline: `${cfg.regulation}: Keine Unterpunktung`,
      detail: `Prognose: Ø ${meanPts.toFixed(2).replace('.', ',')} Pkt. (entspricht ca. Note ${abiGrade}).`,
    };
  }

  // Grundschule Übertritt check
  if (schoolType === 'grundschule') {
    const core = avgs.filter((x) => ['d', 'm', 'hsu'].includes(x.s.short_name.toLowerCase()));
    if (core.length > 0) {
      const coreAvg = core.reduce((a, b) => a + b.avg, 0) / core.length;
      const target =
        coreAvg <= 2.33
          ? 'Gymnasium & Realschule möglich (≤ 2,33)'
          : coreAvg <= 2.66
          ? 'Realschule möglich (≤ 2,66)'
          : 'Mittelschule / Probeunterricht (> 2,66)';
      return {
        level: coreAvg <= 2.66 ? 'good' : 'warn',
        headline: `Übertritts-Schnitt: Ø ${coreAvg.toFixed(2).replace('.', ',')}`,
        detail: target,
      };
    }
  }

  // Standard 1-6 Bavarian RSO / GSO / MSO / BSO check
  const fives = avgs.filter((x) => Math.round(x.avg) === 5).length;
  const sixes = avgs.filter((x) => Math.round(x.avg) === 6).length;
  const ones = avgs.filter((x) => Math.round(x.avg) === 1).length;
  const twos = avgs.filter((x) => Math.round(x.avg) === 2).length;
  const hasAusgleich = ones >= 1 || twos >= 2;

  if (sixes >= 1 || fives >= 2) {
    return {
      level: 'bad',
      headline: `${cfg.regulation}: Vorrückung gefährdet`,
      detail: `${fives}× Note 5, ${sixes}× Note 6 in Vorrückungsfächern.${
        hasAusgleich && (fives === 2 || sixes === 1)
          ? ' Hinweis: Ggf. Notenausgleich möglich (mind. 1× Note 1 oder 2× Note 2 vorhanden).'
          : ''
      }`,
    };
  }
  if (fives === 1) {
    return {
      level: 'warn',
      headline: `${cfg.regulation}: Knapp (1× Note 5)`,
      detail: 'Noch versetzt, aber keine weitere 5 erlaubt.',
    };
  }
  return {
    level: 'good',
    headline: `${cfg.regulation}: Vorrückung sicher`,
    detail: 'Keine Note 5 oder 6 in den Vorrückungsfächern.',
  };
}
