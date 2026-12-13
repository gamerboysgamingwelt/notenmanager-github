import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  Cloud,
  FileInput,
  GraduationCap,
  HardDrive,
  Lock,
  Menu,
  ScanLine,
  ServerCog,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { LegalModal } from '../components/LegalModal';
import '../styles/landing.css';

interface Props {
  onOpenApp: (role?: 'student' | 'parent') => void;
  hasExistingData?: boolean;
}

type DropdownKey = 'funktionen' | 'schularten' | 'projekt';
type PreviewMode = 'realschule' | 'oberstufe' | 'eltern';

interface PreviewSubjectRow {
  name: string;
  big: number[];
  small: number[];
  simBig?: number;
}

const PREVIEW_REALSCHULE: PreviewSubjectRow[] = [
  { name: 'Mathematik', big: [2, 3], small: [2, 2], simBig: 1 },
  { name: 'Deutsch', big: [2, 2], small: [1, 3] },
  { name: 'Englisch', big: [3, 2], small: [2, 3] },
  { name: 'Physik', big: [2], small: [1, 2] },
  { name: 'BwR', big: [1, 2], small: [2] },
];

const PREVIEW_OBERSTUFE: PreviewSubjectRow[] = [
  { name: 'Mathematik (eA)', big: [11], small: [12, 10], simBig: 14 },
  { name: 'Deutsch (eA)', big: [12], small: [11, 13] },
  { name: 'Englisch', big: [10], small: [11, 9] },
  { name: 'Physik', big: [13], small: [12, 12] },
  { name: 'Wirtschaft / Recht', big: [12], small: [13] },
];

const UPCOMING_EXAMS = [
  { subject: 'Mathematik', type: '2. Schulaufgabe', date: 'Fr, 12.12.' },
  { subject: 'Englisch', type: 'Stegreifaufgabe', date: 'Di, 16.12.' },
  { subject: 'Physik', type: 'Kurzarbeit', date: 'Do, 18.12.' },
];

const SCHOOL_CARDS = [
  {
    title: 'Realschule (RSO)',
    badge: 'Noten 1–6 · 2:1',
    meta: 'Wahlpflichtfächergruppen I, II, IIIa, IIIb',
    desc: 'Automatische 2:1-Gewichtung von Schulaufgaben und kleinen Leistungsnachweisen, Vorrückungsprüfung sowie Abschlussprüfung der 10. Klasse.',
  },
  {
    title: 'Gymnasium G9 Mittelstufe',
    badge: 'Noten 1–6 · 2:1',
    meta: 'Zweige NTG, SG, WSG und MuG',
    desc: 'Fachbezogene Gewichtung nach GSO, automatische Warnung an der ,50-Kippgrenze und Übersicht über Vorrückungs- und Ausgleichsregeln.',
  },
  {
    title: 'Gymnasium Oberstufe (Q12/Q13)',
    badge: '0–15 Punkte',
    meta: 'Qualifikationsphase & Abitur-Prognose',
    desc: 'Vollständige Unterstützung des 15-Punkte-Systems mit Unterpunktungs-Warnung unter 5 Punkten und Umrechnung in den Abiturschnitt (1,0–4,0).',
  },
  {
    title: 'FOS / BOS (FOBOSO)',
    badge: '0–15 Punkte',
    meta: 'Technik, Wirtschaft, Sozialwesen, Gestaltung',
    desc: 'Notenpunkte für Vorklasse sowie 11. bis 13. Jahrgangsstufe inklusive Fachabitur- und allgemeiner Abitur-Berechnung.',
  },
  {
    title: 'Mittelschule (MSO)',
    badge: 'Noten 1–6 · 2:1',
    meta: 'Regelklasse und M-Zug',
    desc: 'Transparente Berechnung der Jahresfortgangsnoten sowie integrierte Rechner für den Qualifizierenden Abschluss (Quali) und die Mittlere Reife.',
  },
  {
    title: 'Wirtschaftsschule & weitere',
    badge: 'Noten 1–6 · Flexibel',
    meta: 'WSO · Grundschule (Übertritt) · Berufsschule',
    desc: 'Unterstützt kaufmännische Fächer der Wirtschaftsschule, den Grundschul-Übertritt (D / M / HSU) sowie Lernfelder mit freier Gewichtung.',
  },
];

const MODULES = [
  {
    title: 'Notenberechnung',
    desc: 'Automatischer Schnitt nach großer (2×) und kleiner (1×) Gewichtung inkl. bayerischer ,50-Kippgrenze.',
    Icon: Calculator,
  },
  {
    title: 'Wunschnoten-Rechner',
    desc: '„Was brauche ich in der nächsten Schulaufgabe?“ — Zielnoten sofort berechnen und Szenarien durchspielen.',
    Icon: Target,
  },
  {
    title: 'Eltern-Freigabe',
    desc: 'Sicherer Nur-Lese-Zugang per 6-stelligem Code für ein oder mehrere Kinder, jederzeit widerrufbar.',
    Icon: Users,
  },
  {
    title: 'Exen- & Prüfungs-Scanner',
    desc: 'Schulaufgaben und Exen direkt abfotografieren oder als PDF komprimiert beim jeweiligen Fach ablegen.',
    Icon: ScanLine,
  },
  {
    title: 'Kalender-Import (iCal)',
    desc: 'Direkte Anbindung für WebUntis, Eltern-Portal und Schulmanager Online über bestehende .ics-Kalenderlinks.',
    Icon: Calendar,
  },
  {
    title: 'Schulmanager-Import',
    desc: 'Klassenarbeiten, Termine und Zwischenberichte bequem per Screenshot-Erkennung oder Text-Import übernehmen.',
    Icon: FileInput,
  },
  {
    title: 'Notenentwicklung',
    desc: 'Verlauf, Halbjahresvergleich und Tendenz pro Fach übersichtlich dargestellt ohne komplizierte Tabellen.',
    Icon: TrendingUp,
  },
  {
    title: 'Cloud-Sync (Optional)',
    desc: 'Auf Wunsch geräteübergreifend zwischen Smartphone, Tablet und PC per Discord- oder Google-Login synchronisieren.',
    Icon: Cloud,
  },
  {
    title: 'Local-First Speicher',
    desc: 'Funktioniert sofort ohne Konto direkt im Browser — alle Fächer und Noten bleiben lokal auf deinem Gerät.',
    Icon: HardDrive,
  },
];

const STEPS = [
  {
    num: '1',
    title: 'Schulart & Rolle wählen',
    desc: 'Starte direkt als Schülerin bzw. Schüler mit passender bayerischer Schulart oder verknüpfe dich als Elternteil per 6-stelligem Freigabecode.',
  },
  {
    num: '2',
    title: 'Fächer, Kalender & Scans anlegen',
    desc: 'Trage deine Noten ein, binde deinen iCal-Feed aus Schulmanager Online oder WebUntis an und lege fotografierte Prüfungen geordnet ab.',
  },
  {
    num: '3',
    title: 'Schnitt live verfolgen',
    desc: 'Prüfe jederzeit am Handy oder PC, wo dein Gesamtschnitt steht, welche Fächer kippen und welche Note du in der nächsten Prüfung brauchst.',
  },
];

const PORTAL_HIGHLIGHTS = [
  {
    title: 'Kompatibel mit Schulmanager Online, WebUntis & Eltern-Portal',
    desc: 'Binde bestehende iCal-Feeds (.ics) direkt ein, um Prüfungstermine automatisch zu sehen, und nutze die integrierte Screenshot- und Texterkennung für Klassenarbeiten sowie Zwischenberichte.',
  },
  {
    title: 'Flexibler Speicher: Lokal im Browser oder per Cloud-Sync',
    desc: 'Standardmäßig werden Noten und komprimierte Scans lokal per Browser-Speicher und IndexedDB abgelegt. Bei Bedarf aktivierst du die optionale Datenbank-Synchronisation über mehrere Geräte.',
  },
  {
    title: 'Geschützter Zugriff für Eltern',
    desc: 'Mit einem 6-stelligen Kopplungscode erhalten Eltern einen klaren Nur-Lese-Einblick in Schnitte, Prüfungen und freigegebene Scans — ohne Risiko, Originalnoten versehentlich zu verändern.',
  },
];

function detectLocalGradeData(): boolean {
  try {
    const directKeys = [
      'notenmanager_grades',
      'notenmanager_grades_v1',
      'rsnm_grades',
      'rsnm_subjects',
      'notenmanager_subjects',
      'notenmanager_tour_done',
    ];
    for (const key of directKeys) {
      const val = localStorage.getItem(key);
      if (val && val !== '[]' && val !== '{}' && val !== '0') return true;
    }

    const parentRaw = localStorage.getItem('notenmanager_parent_children_v1');
    if (parentRaw) {
      const parsed = JSON.parse(parentRaw);
      if (Array.isArray(parsed) && parsed.length > 0) return true;
    }

    const profilesRaw = localStorage.getItem('notenmanager_profiles_v1');
    if (profilesRaw) {
      const parsed = JSON.parse(profilesRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (parsed.length > 1) return true;
        const first = parsed[0];
        if (
          first &&
          (first.id !== 'realschule-default' ||
            first.schoolType !== 'realschule' ||
            first.examMode === true ||
            (Array.isArray(first.calendarFeeds) && first.calendarFeeds.length > 0) ||
            (Array.isArray(first.grades) && first.grades.length > 0))
        ) {
          return true;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function calcWeightedAvg(big: number[], small: number[]): number {
  const bigAvg = big.length ? big.reduce((a, b) => a + b, 0) / big.length : null;
  const smallAvg = small.length ? small.reduce((a, b) => a + b, 0) / small.length : null;
  if (bigAvg !== null && smallAvg !== null) return (2 * bigAvg + smallAvg) / 3;
  if (bigAvg !== null) return bigAvg;
  return smallAvg ?? 0;
}

function formatGermanNumber(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

export const LandingPage: React.FC<Props> = ({ onOpenApp, hasExistingData = false }) => {
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('realschule');
  const [simEnabled, setSimEnabled] = useState(false);
  const [legalTab, setLegalTab] = useState<'datenschutz' | 'impressum' | null>(null);

  // Interactive Wunschnoten-Simulation state
  const [simSa1, setSimSa1] = useState<number>(3);
  const [simSmallAvg, setSimSmallAvg] = useState<number>(2.0);
  const [simTarget, setSimTarget] = useState<number>(2);

  const navRef = useRef<HTMLElement>(null);

  const hasSavedGrades = useMemo(
    () => hasExistingData || detectLocalGradeData(),
    [hasExistingData]
  );

  const configuredAppUrl = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_APP_URL;

  const getAppHref = (role: 'student' | 'parent' = 'student'): string => {
    const base = configuredAppUrl ? configuredAppUrl.replace(/\/$/, '') : '/app';
    return role === 'parent' ? `${base}?role=parent` : base;
  };

  const handleAppNavigation = (
    e: React.MouseEvent<HTMLAnchorElement>,
    role: 'student' | 'parent' = 'student'
  ) => {
    if (configuredAppUrl) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    setOpenDropdown(null);
    onOpenApp(role);
  };

  const scrollToSection = (sectionId: string) => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Compute live preview rows & overall average
  const previewRows = useMemo(() => {
    const base = previewMode === 'oberstufe' ? PREVIEW_OBERSTUFE : PREVIEW_REALSCHULE;
    return base.map((row) => {
      const effectiveBig =
        simEnabled && previewMode !== 'eltern' && row.simBig !== undefined
          ? [...row.big, row.simBig]
          : row.big;
      const avg = calcWeightedAvg(effectiveBig, row.small);
      return {
        ...row,
        effectiveBig,
        avg,
        hasSim: simEnabled && previewMode !== 'eltern' && row.simBig !== undefined,
      };
    });
  }, [previewMode, simEnabled]);

  const previewOverallAvg = useMemo(() => {
    const sum = previewRows.reduce((acc, r) => acc + r.avg, 0);
    return sum / previewRows.length;
  }, [previewRows]);

  // Compute interactive Wunschnoten-Simulation result (2:1 weighting)
  const simCalculation = useMemo(() => {
    const currentAvg = (2 * simSa1 + simSmallAvg) / 3;
    let bestSafeGrade: number | null = null;
    let bestKipptGrade: number | null = null;

    for (let nextSa = 6; nextSa >= 1; nextSa--) {
      const nextBigAvg = (simSa1 + nextSa) / 2;
      const nextFinal = (2 * nextBigAvg + simSmallAvg) / 3;
      if (nextFinal <= simTarget + 0.495) {
        bestSafeGrade = nextSa;
      } else if (nextFinal <= simTarget + 0.505 && bestKipptGrade === null) {
        bestKipptGrade = nextSa;
      }
    }

    return { currentAvg, bestSafeGrade, bestKipptGrade };
  }, [simSa1, simSmallAvg, simTarget]);

  const topCtaLabel = hasSavedGrades ? 'Direkt zu deinen Noten' : 'App öffnen';

  return (
    <div className="nm-landing" id="top">
      {/* ================================================================
          1. STICKY TOP-NAVIGATION (#15528d)
         ================================================================ */}
      <header className="nm-nav" ref={navRef}>
        <div className="nm-container nm-nav-inner">
          <a
            href="#top"
            className="nm-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="nm-brand-logo-box">
              <img src="/logo.png" alt="Logo Bayerischer Notenmanager" />
            </span>
            <span>Bayerischer Notenmanager</span>
          </a>

          <nav className="nm-nav-links" aria-label="Hauptnavigation">
            {/* Dropdown: Funktionen */}
            <div className="nm-dropdown">
              <button
                type="button"
                className="nm-dropdown-trigger"
                aria-expanded={openDropdown === 'funktionen'}
                aria-haspopup="true"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'funktionen' ? null : 'funktionen'))
                }
              >
                <span>Funktionen</span>
                <ChevronDown size={15} strokeWidth={2} className="nm-dropdown-chevron" />
              </button>
              {openDropdown === 'funktionen' && (
                <div className="nm-dropdown-menu" role="menu">
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('module')}
                  >
                    <Calculator size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Alle Module im Überblick</span>
                      <span className="nm-dropdown-item-desc">
                        Notenberechnung, Wunschnoten, Scanner & Entwicklung
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('wunschnoten-demo')}
                  >
                    <Target size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Wunschnoten-Simulation</span>
                      <span className="nm-dropdown-item-desc">
                        2:1-Gewichtung und bayerische ,50-Kippgrenze live testen
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('einstieg')}
                  >
                    <SlidersHorizontal
                      size={16}
                      strokeWidth={1.75}
                      className="nm-dropdown-item-icon"
                    />
                    <span>
                      <span className="nm-dropdown-item-title">So einfach geht der Einstieg</span>
                      <span className="nm-dropdown-item-desc">
                        In 3 Schritten für Schülerinnen, Schüler und Eltern
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Dropdown: Schularten & Portale */}
            <div className="nm-dropdown">
              <button
                type="button"
                className="nm-dropdown-trigger"
                aria-expanded={openDropdown === 'schularten'}
                aria-haspopup="true"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'schularten' ? null : 'schularten'))
                }
              >
                <span>Schularten & Portale</span>
                <ChevronDown size={15} strokeWidth={2} className="nm-dropdown-chevron" />
              </button>
              {openDropdown === 'schularten' && (
                <div className="nm-dropdown-menu" role="menu">
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('schularten')}
                  >
                    <GraduationCap size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Bayerische Schularten</span>
                      <span className="nm-dropdown-item-desc">
                        Realschule, Gymnasium G9/Oberstufe, FOS/BOS, MS & WS
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('portal-import')}
                  >
                    <Calendar size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">
                        Schulmanager, WebUntis & Eltern-Portal
                      </span>
                      <span className="nm-dropdown-item-desc">
                        iCal-Kalenderfeeds, OCR-Import und Eltern-Freigabe
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Dropdown: Über das Projekt */}
            <div className="nm-dropdown">
              <button
                type="button"
                className="nm-dropdown-trigger"
                aria-expanded={openDropdown === 'projekt'}
                aria-haspopup="true"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'projekt' ? null : 'projekt'))
                }
              >
                <span>Über das Projekt</span>
                <ChevronDown size={15} strokeWidth={2} className="nm-dropdown-chevron" />
              </button>
              {openDropdown === 'projekt' && (
                <div className="nm-dropdown-menu" role="menu">
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => scrollToSection('datenschutz')}
                  >
                    <ShieldCheck size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Datenschutz & Sicherheit</span>
                      <span className="nm-dropdown-item-desc">
                        Local-First Prinzip, HTTPS und kein Tracking
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setOpenDropdown(null);
                      setLegalTab('datenschutz');
                    }}
                  >
                    <Lock size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Datenschutzerklärung (DSGVO)</span>
                      <span className="nm-dropdown-item-desc">
                        Informationen zu Speicherung, Export & Löschung
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nm-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setOpenDropdown(null);
                      setLegalTab('impressum');
                    }}
                  >
                    <FileInput size={16} strokeWidth={1.75} className="nm-dropdown-item-icon" />
                    <span>
                      <span className="nm-dropdown-item-title">Hinweise & Impressum</span>
                      <span className="nm-dropdown-item-desc">
                        Unabhängiges Schülerprojekt & Kontakt
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </nav>

          <div className="nm-nav-right">
            <a
              id="nav-open-app-btn"
              href={getAppHref('student')}
              className="nm-btn nm-btn-accent nm-nav-cta"
              onClick={(e) => handleAppNavigation(e, 'student')}
            >
              <span>{topCtaLabel}</span>
              <ArrowRight size={15} strokeWidth={2.2} />
            </a>

            <button
              type="button"
              className="nm-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Menü schließen' : 'Menü öffnen'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="nm-mobile-drawer">
            <div className="nm-mobile-group">
              <div className="nm-mobile-group-title">Funktionen</div>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('module')}
              >
                Alle Funktionen & Module
              </button>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('wunschnoten-demo')}
              >
                Wunschnoten-Simulation
              </button>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('einstieg')}
              >
                So einfach geht der Einstieg
              </button>
            </div>

            <div className="nm-mobile-group">
              <div className="nm-mobile-group-title">Schularten & Portale</div>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('schularten')}
              >
                Unterstützte bayerische Schularten
              </button>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('portal-import')}
              >
                Schulmanager, WebUntis & Eltern-Portal
              </button>
            </div>

            <div className="nm-mobile-group">
              <div className="nm-mobile-group-title">Über das Projekt</div>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => scrollToSection('datenschutz')}
              >
                Datenschutz & Sicherheit
              </button>
              <button
                type="button"
                className="nm-mobile-link"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLegalTab('impressum');
                }}
              >
                Hinweise & Impressum
              </button>
            </div>

            <div className="nm-mobile-actions">
              <a
                href={getAppHref('student')}
                className="nm-btn nm-btn-accent"
                onClick={(e) => handleAppNavigation(e, 'student')}
              >
                <span>{topCtaLabel}</span>
                <ArrowRight size={15} />
              </a>
              <a
                href={getAppHref('parent')}
                className="nm-btn nm-btn-outline-white"
                onClick={(e) => handleAppNavigation(e, 'parent')}
              >
                <Users size={15} />
                <span>Eltern-Code eingeben</span>
              </a>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* ================================================================
            2. HERO-BEREICH (#15528d)
           ================================================================ */}
        <section className="nm-hero" aria-labelledby="hero-heading">
          <div className="nm-container nm-hero-grid">
            <div>
              <h1 id="hero-heading" className="nm-hero-title">
                Behalte deinen <mark className="nm-hero-highlight">Notenschnitt</mark> im Blick
              </h1>
              <p className="nm-hero-subtitle">
                Die kostenlose Notenverwaltung für bayerische Schülerinnen, Schüler und Eltern. Mit
                automatischer Gewichtung, Kalender-Import und Dokumenten-Scanner.
              </p>

              <div className="nm-hero-actions">
                <a
                  id="hero-start-app-btn"
                  href={getAppHref('student')}
                  className="nm-btn nm-btn-white nm-btn-lg"
                  onClick={(e) => handleAppNavigation(e, 'student')}
                >
                  <span>Notenmanager starten</span>
                  <ArrowRight size={16} strokeWidth={2.2} />
                </a>

                <a
                  id="hero-parent-code-btn"
                  href={getAppHref('parent')}
                  className="nm-btn nm-btn-outline-white nm-btn-lg"
                  onClick={(e) => handleAppNavigation(e, 'parent')}
                >
                  <Users size={16} strokeWidth={1.9} />
                  <span>Eltern-Code eingeben</span>
                </a>

                <button
                  id="hero-features-btn"
                  type="button"
                  className="nm-btn nm-btn-ghost-white nm-btn-lg"
                  onClick={() => scrollToSection('module')}
                >
                  <span>Funktionen ansehen</span>
                  <ArrowDown size={15} strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Interaktive Desktop- & Smartphone-Gerätevorschau */}
            <div className="nm-device-stage" aria-label="Interaktive Vorschau des Notenmanagers">
              <div className="nm-laptop">
                <div className="nm-laptop-chrome">
                  <div className="nm-laptop-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="nm-laptop-url">app.notenmanager.ichbingamerboy.de</div>
                  <div style={{ width: 32 }} aria-hidden="true" />
                </div>

                <div className="nm-laptop-screen">
                  <div className="nm-mock-topbar">
                    <span className="nm-mock-brand">
                      <GraduationCap size={13} strokeWidth={2} />
                      Bayerischer Notenmanager
                    </span>
                    <div className="nm-mock-tabs" role="tablist" aria-label="Vorschau-Modus">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === 'realschule'}
                        className={`nm-mock-tab${previewMode === 'realschule' ? ' active' : ''}`}
                        onClick={() => setPreviewMode('realschule')}
                      >
                        Realschule 1–6
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === 'oberstufe'}
                        className={`nm-mock-tab${previewMode === 'oberstufe' ? ' active' : ''}`}
                        onClick={() => setPreviewMode('oberstufe')}
                      >
                        Oberstufe 0–15
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === 'eltern'}
                        className={`nm-mock-tab${previewMode === 'eltern' ? ' active' : ''}`}
                        onClick={() => setPreviewMode('eltern')}
                      >
                        Eltern-Ansicht
                      </button>
                    </div>
                  </div>

                  <div className="nm-mock-body">
                    <div className="nm-mock-kpis">
                      <div className="nm-mock-kpi">
                        <div className="nm-mock-kpi-label">Gesamtschnitt</div>
                        <div className="nm-mock-kpi-val">
                          {previewMode === 'oberstufe'
                            ? `${formatGermanNumber(previewOverallAvg)} Pkt.`
                            : formatGermanNumber(previewOverallAvg)}
                        </div>
                      </div>
                      <div className="nm-mock-kpi">
                        <div className="nm-mock-kpi-label">
                          {previewMode === 'oberstufe' ? 'Unterpunktungen' : 'Vorrückung'}
                        </div>
                        <div className="nm-mock-kpi-val good">
                          {previewMode === 'oberstufe' ? '0 Defizite' : 'Gesichert'}
                        </div>
                      </div>
                      <div className="nm-mock-kpi">
                        <div className="nm-mock-kpi-label">Prüfung</div>
                        <div className="nm-mock-kpi-val" style={{ fontSize: 12.5, paddingTop: 2 }}>
                          Mathe SA · Fr
                        </div>
                      </div>
                    </div>

                    <div className="nm-mock-table-wrap">
                      <table className="nm-mock-table">
                        <thead>
                          <tr>
                            <th>Fach</th>
                            <th>Groß (2×)</th>
                            <th>Klein (1×)</th>
                            <th style={{ textAlign: 'right' }}>Schnitt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.map((row) => {
                            const frac = row.avg - Math.floor(row.avg);
                            const isKippt =
                              previewMode !== 'oberstufe' && frac >= 0.45 && frac <= 0.55;
                            return (
                              <tr key={row.name}>
                                <td style={{ fontWeight: 600 }}>{row.name}</td>
                                <td>
                                  {row.big.map((g, idx) => (
                                    <span key={idx} className="nm-mock-chip">
                                      {g}
                                    </span>
                                  ))}
                                  {row.hasSim && row.simBig !== undefined && (
                                    <span className="nm-mock-chip sim" title="Simulationsnote">
                                      {row.simBig}
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {row.small.map((g, idx) => (
                                    <span key={idx} className="nm-mock-chip">
                                      {g}
                                    </span>
                                  ))}
                                </td>
                                <td style={{ textAlign: 'right', fontWeight: 700 }}>
                                  {formatGermanNumber(row.avg)}
                                  {isKippt && <span className="nm-mock-badge-kippt">KIPPT</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="nm-mock-toolbar">
                      {previewMode === 'eltern' ? (
                        <span className="nm-mock-parent-tag">
                          <Lock size={11} />
                          Nur-Lese-Modus aktiv (Code: 482-915)
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={`nm-mock-sim-btn${simEnabled ? ' active' : ''}`}
                          onClick={() => setSimEnabled((v) => !v)}
                        >
                          {simEnabled
                            ? 'Simulation zurücksetzen'
                            : previewMode === 'oberstufe'
                              ? 'Was-wäre-wenn: +14 Pkt. in Mathe testen'
                              : 'Was-wäre-wenn: +1 in Mathe testen'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="nm-laptop-base" aria-hidden="true" />

              {/* Davor liegendes Smartphone-Mockup */}
              <div className="nm-phone" aria-label="Mobile Vorschau mit anstehenden Prüfungen">
                <div className="nm-phone-notch" aria-hidden="true" />
                <div className="nm-phone-screen">
                  <div className="nm-phone-head">
                    <span>Notenmanager</span>
                    <span className="nm-phone-avg-pill">
                      {previewMode === 'oberstufe'
                        ? `${formatGermanNumber(previewOverallAvg)} P.`
                        : `Ø ${formatGermanNumber(previewOverallAvg)}`}
                    </span>
                  </div>
                  <div className="nm-phone-body">
                    <div className="nm-phone-section-title">Anstehende Prüfungen</div>
                    {UPCOMING_EXAMS.map((exam) => (
                      <div key={exam.subject} className="nm-phone-exam">
                        <div>
                          <div className="nm-phone-exam-name">{exam.subject}</div>
                          <div className="nm-phone-exam-sub">{exam.type}</div>
                        </div>
                        <span className="nm-phone-exam-date">{exam.date}</span>
                      </div>
                    ))}
                  </div>
                  <div className="nm-phone-foot">
                    <span>iCal-Sync aktiv</span>
                    <span>Lokal</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            3. DIREKT-EINSTIEGS-BALKEN (#0e3b68)
           ================================================================ */}
        <section className="nm-entry-bar" aria-label="Direkteinstieg für bestehende Nutzer">
          <div className="nm-container nm-entry-bar-inner">
            <p className="nm-entry-bar-text">
              Du nutzt den Notenmanager bereits oder hast einen Eltern-Code erhalten?
            </p>
            <a
              id="entry-bar-open-app-btn"
              href={getAppHref('student')}
              className="nm-btn nm-btn-accent"
              onClick={(e) => handleAppNavigation(e, 'student')}
            >
              <span>App öffnen / Anmelden</span>
              <ArrowRight size={15} strokeWidth={2.2} />
            </a>
          </div>
        </section>

        {/* ================================================================
            4. UNTERSTÜTZTE SCHULARTEN & RECHENLOGIK (#ffffff)
           ================================================================ */}
        <section id="schularten" className="nm-section nm-section-white">
          <div className="nm-container">
            <div className="nm-section-head">
              <h2 className="nm-section-title">Passend für alle bayerischen Schularten</h2>
              <p className="nm-section-lead">
                Vorkonfigurierte Gewichtungsregeln, Notenskalen und Prüfungsrechner nach den
                aktuellen bayerischen Schulordnungen — jederzeit auf deine Klasse anpassbar.
              </p>
            </div>

            <div className="nm-school-grid">
              {SCHOOL_CARDS.map((school) => (
                <article key={school.title} className="nm-school-card">
                  <div className="nm-school-card-head">
                    <h3 className="nm-school-card-title">{school.title}</h3>
                    <span className="nm-school-badge">{school.badge}</span>
                  </div>
                  <div className="nm-school-card-meta">{school.meta}</div>
                  <p className="nm-school-card-desc">{school.desc}</p>
                </article>
              ))}
            </div>

            {/* Rechenlogik & Interaktive Was-wäre-wenn-Wunschnoten-Simulation */}
            <div id="wunschnoten-demo" className="nm-sim-panel">
              <div>
                <h3 className="nm-sim-info-title">
                  Bayerische Rechenlogik & „Was-wäre-wenn“-Wunschnoten-Simulation
                </h3>
                <p className="nm-sim-info-text">
                  Statt starrer Durchschnittswerte berücksichtigt der Notenmanager die getrennte
                  Gewichtung von großen und kleinen Leistungsnachweisen sowie knappe Rundungsgrenzen.
                </p>
                <ul className="nm-sim-rules">
                  <li>
                    <Check size={16} strokeWidth={2.2} />
                    <span>
                      <strong>2:1-Gewichtung:</strong> Schulaufgaben zählen doppelt gegenüber dem
                      Schnitt aus Exen, Kurzarbeiten und mündlichen Noten.
                    </span>
                  </li>
                  <li>
                    <Check size={16} strokeWidth={2.2} />
                    <span>
                      <strong>,50-Kippgrenze:</strong> Fächer zwischen <code>x,45</code> und{' '}
                      <code>x,55</code> werden automatisch als KIPPT markiert.
                    </span>
                  </li>
                  <li>
                    <Check size={16} strokeWidth={2.2} />
                    <span>
                      <strong>Live-Simulation:</strong> Teste geplante Prüfungsnoten risikofrei,
                      ohne deine echten Einträge zu verändern.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="nm-sim-widget" aria-label="Beispielrechner für Wunschnoten">
                <div className="nm-sim-widget-head">
                  <span className="nm-sim-widget-title">
                    <Target size={15} strokeWidth={2} />
                    Wunschnoten-Simulation (Beispiel 2:1)
                  </span>
                  <span className="nm-school-badge">
                    Aktuell Ø {formatGermanNumber(simCalculation.currentAvg)}
                  </span>
                </div>

                <div className="nm-sim-fields">
                  <div className="nm-sim-field">
                    <label htmlFor="sim-sa1">1. Schulaufgabe</label>
                    <select
                      id="sim-sa1"
                      value={simSa1}
                      onChange={(e) => setSimSa1(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          Note {n}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="nm-sim-field">
                    <label htmlFor="sim-small">Kleine LN (Ø)</label>
                    <select
                      id="sim-small"
                      value={simSmallAvg}
                      onChange={(e) => setSimSmallAvg(Number(e.target.value))}
                    >
                      {[1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0].map((v) => (
                        <option key={v} value={v}>
                          {formatGermanNumber(v)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="nm-sim-field">
                    <label htmlFor="sim-target">Wunsch-Zeugnis</label>
                    <select
                      id="sim-target"
                      value={simTarget}
                      onChange={(e) => setSimTarget(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4].map((t) => (
                        <option key={t} value={t}>
                          Note {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="nm-sim-result" role="status" aria-live="polite">
                  {simCalculation.bestSafeGrade !== null ? (
                    <>
                      Für eine sichere <strong>Note {simTarget}</strong> brauchst du in der nächsten
                      Schulaufgabe mindestens eine <strong>{simCalculation.bestSafeGrade}</strong>.
                    </>
                  ) : simCalculation.bestKipptGrade !== null ? (
                    <>
                      Mit einer <strong>{simCalculation.bestKipptGrade}</strong> in der nächsten
                      Schulaufgabe erreichst du genau die{' '}
                      <strong>,50-Kippgrenze zur Note {simTarget}</strong>.
                    </>
                  ) : (
                    <>
                      Mit einer einzelnen Schulaufgabe allein ist <strong>Note {simTarget}</strong>{' '}
                      rechnerisch noch nicht erreichbar — zusätzliche kleine Leistungsnachweise
                      verbessern den Schnitt weiter.
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            5. FUNKTIONS- & MODUL-RASTER (#15528d)
           ================================================================ */}
        <section id="module" className="nm-section nm-section-blue">
          <div className="nm-container">
            <div className="nm-section-head">
              <h2 className="nm-section-title">Alle Funktionen für deinen Schulalltag</h2>
              <p className="nm-section-lead">
                Klar strukturierte Werkzeuge für Noten, Prüfungen, Kalender und Eltern-Austausch —
                kostenlos im Browser und als mobile Web-App.
              </p>
            </div>

            <div className="nm-module-grid">
              {MODULES.map(({ title, desc, Icon }) => (
                <div key={title} className="nm-module-item">
                  <div className="nm-module-icon" aria-hidden="true">
                    <Icon size={21} strokeWidth={1.6} />
                  </div>
                  <div>
                    <h3 className="nm-module-title">{title}</h3>
                    <p className="nm-module-desc">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            6. SO EINFACH GEHT DER EINSTIEG (#f4f6f9)
           ================================================================ */}
        <section id="einstieg" className="nm-section nm-section-gray">
          <div className="nm-container">
            <div className="nm-section-head">
              <h2 className="nm-section-title">So einfach geht der Einstieg</h2>
              <p className="nm-section-lead">
                Ohne komplizierte Einrichtung direkt im Browser starten — auf Smartphone, Tablet
                oder PC.
              </p>
            </div>

            <div className="nm-steps-grid">
              {STEPS.map((step) => (
                <div key={step.num} className="nm-step-card">
                  <span className="nm-step-num" aria-hidden="true">
                    {step.num}
                  </span>
                  <h3 className="nm-step-title">{step.title}</h3>
                  <p className="nm-step-desc">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="nm-steps-cta">
              <a
                id="steps-start-now-btn"
                href={getAppHref('student')}
                className="nm-btn nm-btn-accent nm-btn-lg"
                onClick={(e) => handleAppNavigation(e, 'student')}
              >
                <span>Jetzt kostenlos starten</span>
                <ArrowRight size={16} strokeWidth={2.2} />
              </a>
            </div>
          </div>
        </section>

        {/* ================================================================
            7. PORTAL- & DATENIMPORT-SEKTION (#ffffff)
           ================================================================ */}
        <section id="portal-import" className="nm-section nm-section-white">
          <div className="nm-container">
            <div className="nm-section-head">
              <h2 className="nm-section-title">
                Kompatibel mit deinen Schulportalen & flexibel beim Speicher
              </h2>
              <p className="nm-section-lead">
                Kein doppeltes Abtippen von Prüfungsterminen und volle Kontrolle darüber, wo deine
                Daten liegen.
              </p>
            </div>

            <div className="nm-portal-layout">
              <div className="nm-check-list">
                {PORTAL_HIGHLIGHTS.map((item) => (
                  <div key={item.title} className="nm-check-item">
                    <span className="nm-check-icon" aria-hidden="true">
                      <Check size={20} strokeWidth={2.4} />
                    </span>
                    <div>
                      <h3 className="nm-check-title">{item.title}</h3>
                      <p className="nm-check-desc">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <aside className="nm-compat-card" aria-label="Unterstützte Schnittstellen und Modi">
                <div className="nm-compat-head">
                  <Calendar size={16} strokeWidth={1.8} />
                  <span>Unterstützte Schnittstellen & Betriebsmodi</span>
                </div>
                <div className="nm-compat-rows">
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">WebUntis &amp; Eltern-Portal</span>
                    <span className="nm-compat-row-tag">iCal (.ics) + OCR-Import</span>
                  </div>
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">bycs / mebis, IServ &amp; EduPage</span>
                    <span className="nm-compat-row-tag">Kalender-Feeds (.ics)</span>
                  </div>
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">Schulmanager &amp; Noten-Apps</span>
                    <span className="nm-compat-row-tag">CSV / JSON / Screenshot</span>
                  </div>
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">Lokaler Browser-Speicher</span>
                    <span className="nm-compat-row-tag">Local-First / IndexedDB</span>
                  </div>
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">Optionaler Cloud-Sync</span>
                    <span className="nm-compat-row-tag">Discord / Google OAuth</span>
                  </div>
                  <div className="nm-compat-row">
                    <span className="nm-compat-row-name">Eltern-Zugang</span>
                    <span className="nm-compat-row-tag">6-stelliger Lese-Code</span>
                  </div>
                </div>
                <div className="nm-compat-foot">
                  <span>Direkt im Browser nutzbar, kein Download nötig.</span>
                  <a
                    href={getAppHref('student')}
                    className="nm-footer-link"
                    onClick={(e) => handleAppNavigation(e, 'student')}
                  >
                    Zur App →
                  </a>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* ================================================================
            8. DATENSCHUTZ & SICHERHEIT (#15528d)
           ================================================================ */}
        <section id="datenschutz" className="nm-section nm-section-blue">
          <div className="nm-container">
            <div className="nm-section-head">
              <h2 className="nm-section-title">Deine Daten gehören dir</h2>
              <p className="nm-section-lead">
                Entwickelt mit Fokus auf Datensparsamkeit — ohne versteckte Tracker und ohne
                Weitergabe an Dritte.
              </p>
            </div>

            <div className="nm-privacy-grid">
              <div className="nm-privacy-col">
                <div className="nm-privacy-icon" aria-hidden="true">
                  <ServerCog size={26} strokeWidth={1.6} />
                </div>
                <h3 className="nm-privacy-title">Local-First Prinzip</h3>
                <p className="nm-privacy-text">
                  Local-First Prinzip – alle Noten bleiben auf Wunsch rein lokal auf deinem Gerät.
                </p>
              </div>

              <div className="nm-privacy-col">
                <div className="nm-privacy-icon" aria-hidden="true">
                  <Lock size={26} strokeWidth={1.6} />
                </div>
                <h3 className="nm-privacy-title">Verschlüsselt & geschützt</h3>
                <p className="nm-privacy-text">
                  Verschlüsselte Übertragung (HTTPS) und geschützte Cloud-Ablage für hochgeladene
                  Scans.
                </p>
              </div>

              <div className="nm-privacy-col">
                <div className="nm-privacy-icon" aria-hidden="true">
                  <ShieldCheck size={26} strokeWidth={1.6} />
                </div>
                <h3 className="nm-privacy-title">Kein Tracking, keine Werbung</h3>
                <p className="nm-privacy-text">
                  Kein Tracking, keine Werbung und keine Weitergabe von Schülerdaten an Dritte.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================================================================
          9. FOOTER (#f8fafc)
         ================================================================ */}
      <footer className="nm-footer">
        <div className="nm-container nm-footer-inner">
          <p className="nm-footer-note">
            Unabhängiges Schülerprojekt – keine offizielle Plattform des Bayerischen
            Staatsministeriums für Unterricht und Kultus.
          </p>
          <div className="nm-footer-links">
            <button
              type="button"
              className="nm-footer-link"
              onClick={() => setLegalTab('datenschutz')}
            >
              Datenschutz
            </button>
            <a
              href={getAppHref('student')}
              className="nm-footer-link"
              onClick={(e) => handleAppNavigation(e, 'student')}
            >
              App öffnen
            </a>
            <button
              type="button"
              className="nm-footer-link"
              onClick={() => setLegalTab('impressum')}
            >
              Hinweise
            </button>
          </div>
        </div>
      </footer>

      {legalTab && <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} />}
    </div>
  );
};
