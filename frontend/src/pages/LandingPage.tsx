import React, { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  Cloud,
  FileScan,
  FileSpreadsheet,
  HardDrive,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Upload,
  Users,
} from 'lucide-react';

interface Props {
  onOpenApp: (role?: 'student' | 'parent', options?: { openImport?: boolean }) => void;
}

const SCHOOL_TYPES_LIST = [
  {
    name: 'Realschule (RSO)',
    scale: 'Noten 1–6 · 2:1',
    detail: 'WPFG I, II, IIIa, IIIb, automatische Vorrückungsprüfung und Abschlussprüfungs-Rechner (10. Kl.).',
  },
  {
    name: 'Gymnasium G9 & Oberstufe (GSO)',
    scale: 'Noten 1–6 / 0–15 Pkt.',
    detail: 'Mittelstufe mit 2:1-Gewichtung sowie Q12/Q13-Punktesystem mit Unterpunktungs-Warnung und Abiturnoten-Prognose.',
  },
  {
    name: 'FOS / BOS (FOBOSO)',
    scale: '0–15 Punkte',
    detail: 'Alle Ausbildungsrichtungen (Technik, Wirtschaft, Sozialwesen, Gestaltung) inkl. Fachabitur-Rechner.',
  },
  {
    name: 'Mittelschule (MSO)',
    scale: 'Noten 1–6',
    detail: 'Regelklasse und M-Zug mit integriertem Quali- und Mittlere-Reife-Rechner.',
  },
  {
    name: 'Wirtschafts- & Berufsschule',
    scale: 'Noten 1–6 · flexibel',
    detail: 'Freie Gewichtung für Lernfelder, Kernfächer und betriebliche Leistungsnachweise.',
  },
];

const MODULE_GRID = [
  {
    icon: Calculator,
    title: 'Notenberechnung',
    desc: 'Automatischer Schnitt nach großer und kleiner Gewichtung für alle bayerischen Schularten.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Wunschnoten-Rechner',
    desc: '„Was brauche ich in der nächsten Schulaufgabe?“ — sofort per Was-wäre-wenn-Simulation prüfen.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Umzugs- & App-Import',
    desc: 'Bestehende Noten per CSV-Tabelle, JSON-Backup oder Screenshot in Sekunden übernehmen.',
  },
  {
    icon: Users,
    title: 'Eltern-Freigabe',
    desc: 'Sicherer Nur-Lese-Zugang für Eltern per 6-stelligem Code — jederzeit widerrufbar.',
  },
  {
    icon: FileScan,
    title: 'Exen- & Prüfungs-Scanner',
    desc: 'Geschriebene Schulaufgaben und Exen direkt abfotografieren, kategorisieren und ablegen.',
  },
  {
    icon: Calendar,
    title: 'Kalender-Import (iCal)',
    desc: 'Direkte Anbindung für WebUntis, Eltern-Portal, Schulmanager Online und sonstige .ics-Feeds.',
  },
  {
    icon: Upload,
    title: 'Schulmanager-Import',
    desc: 'Klassenarbeiten-Übersicht bequem per Screenshot (OCR) oder Copy-Paste übernehmen.',
  },
  {
    icon: Cloud,
    title: 'Cloud-Sync (Optional)',
    desc: 'Geräteübergreifende Synchronisierung auf Wunsch per Discord- oder Google-Login.',
  },
  {
    icon: HardDrive,
    title: 'Local-First Speicher',
    desc: 'Funktioniert sofort ohne Registrierung und ohne Konto direkt im eigenen Browser.',
  },
];

export const LandingPage: React.FC<Props> = ({ onOpenApp }) => {
  const [openMenu, setOpenMenu] = useState<'features' | 'schools' | 'about' | null>(null);
  const [infoDialog, setInfoDialog] = useState<'privacy' | 'hints' | null>(null);

  const hasLocalData = Boolean(
    localStorage.getItem('notenmanager_profiles_v1') || localStorage.getItem('rsnm_theme')
  );
  const appUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_APP_URL;

  const goApp = (role: 'student' | 'parent' = 'student', openImport = false) => {
    if (appUrl) {
      const qs = role === 'parent' ? '?role=parent' : openImport ? '?import=1' : '';
      window.location.href = `${appUrl}${qs}`;
      return;
    }
    onOpenApp(role, { openImport });
  };

  const scrollToSection = (id: string) => {
    setOpenMenu(null);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="lp-root" onClick={() => openMenu && setOpenMenu(null)}>
      {/* 1. STICKY TOP-NAVIGATION (#15528d) */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a
            href="#top"
            className="lp-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="lp-logo-box">
              <img src="/logo.png" alt="Bayerischer Notenmanager" />
            </span>
            <span>Bayerischer Notenmanager</span>
          </a>

          <nav className="lp-nav-links" aria-label="Hauptnavigation" onClick={(e) => e.stopPropagation()}>
            <div className="lp-dropdown-wrap">
              <button
                type="button"
                className="lp-nav-btn"
                onClick={() => setOpenMenu((m) => (m === 'features' ? null : 'features'))}
              >
                Funktionen <ChevronDown size={13} />
              </button>
              {openMenu === 'features' && (
                <div className="lp-dropdown">
                  <button type="button" onClick={() => scrollToSection('module')}>
                    Alle 9 Module im Überblick
                  </button>
                  <button type="button" onClick={() => scrollToSection('einstieg')}>
                    So einfach geht der Einstieg
                  </button>
                  <button type="button" onClick={() => goApp('parent')}>
                    Eltern-Zugang (Nur-Lese-Modus)
                  </button>
                </div>
              )}
            </div>

            <div className="lp-dropdown-wrap">
              <button
                type="button"
                className="lp-nav-btn"
                onClick={() => setOpenMenu((m) => (m === 'schools' ? null : 'schools'))}
              >
                Schularten &amp; Import <ChevronDown size={13} />
              </button>
              {openMenu === 'schools' && (
                <div className="lp-dropdown">
                  <button type="button" onClick={() => scrollToSection('schularten')}>
                    Unterstützte bayerische Schularten
                  </button>
                  <button type="button" onClick={() => scrollToSection('import')}>
                    Umzug aus anderen Apps &amp; Portalen
                  </button>
                  <button type="button" onClick={() => goApp('student', true)}>
                    Daten jetzt importieren (CSV / OCR)
                  </button>
                </div>
              )}
            </div>

            <div className="lp-dropdown-wrap">
              <button
                type="button"
                className="lp-nav-btn"
                onClick={() => setOpenMenu((m) => (m === 'about' ? null : 'about'))}
              >
                Über das Projekt <ChevronDown size={13} />
              </button>
              {openMenu === 'about' && (
                <div className="lp-dropdown">
                  <button type="button" onClick={() => scrollToSection('datenschutz')}>
                    Datenschutz &amp; Local-First
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setInfoDialog('hints');
                    }}
                  >
                    Hinweise zum Projekt
                  </button>
                </div>
              )}
            </div>
          </nav>

          <button
            type="button"
            className="lp-btn-accent"
            onClick={() => goApp('student')}
          >
            {hasLocalData ? 'Direkt zu deinen Noten' : 'App öffnen'}
          </button>
        </div>
      </header>

      {/* 2. HERO-BEREICH (#15528d) */}
      <section id="top" className="lp-hero">
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-copy">
            <h1 className="lp-hero-title">
              Behalte deinen <mark className="lp-highlight">Notenschnitt</mark> im Blick
            </h1>
            <p className="lp-hero-sub">
              Die kostenlose Notenverwaltung für bayerische Schülerinnen, Schüler und Eltern. Mit automatischer Gewichtung, App-Import, Kalender-Anbindung und Dokumenten-Scanner.
            </p>
            <div className="lp-hero-actions">
              <button type="button" className="lp-btn-white" onClick={() => goApp('student')}>
                Notenmanager starten
                <ArrowRight size={14} />
              </button>
              <button type="button" className="lp-btn-outline" onClick={() => goApp('student', true)}>
                Daten aus App importieren
              </button>
              <button type="button" className="lp-btn-outline" onClick={() => goApp('parent')}>
                Eltern-Code eingeben
              </button>
            </div>
          </div>

          {/* Rechte Seite: Desktop- & Smartphone-Gerätevorschau */}
          <div className="lp-mockup-stage" aria-label="Vorschau der Notenmanager-Oberfläche">
            <div className="lp-laptop">
              <div className="lp-laptop-bar">
                <span className="lp-dot" />
                <span className="lp-dot" />
                <span className="lp-dot" />
                <span className="lp-url">notenmanager.ichbingamerboy.de/app</span>
              </div>
              <div className="lp-laptop-screen">
                <div className="lp-mock-top">
                  <span>Bayern Notenmanager · Realschule (Zweig I)</span>
                  <span className="lp-mock-avg">Ø 1,83</span>
                </div>
                <div className="lp-mock-table">
                  <div className="lp-mock-row lp-mock-head">
                    <span>Fach</span>
                    <span>SA (2×)</span>
                    <span>Kl. LN (1×)</span>
                    <span>Ø</span>
                  </div>
                  <div className="lp-mock-row">
                    <span>Mathematik</span>
                    <span>2 · 1</span>
                    <span>2 · 2</span>
                    <strong className="lp-g-good">1,67</strong>
                  </div>
                  <div className="lp-mock-row">
                    <span>Deutsch</span>
                    <span>2 · 3</span>
                    <span>2 · 1</span>
                    <strong className="lp-g-good">2,17</strong>
                  </div>
                  <div className="lp-mock-row">
                    <span>Physik</span>
                    <span>1 · 2</span>
                    <span>1</span>
                    <strong className="lp-g-good">1,40</strong>
                  </div>
                  <div className="lp-mock-row">
                    <span>Englisch</span>
                    <span>2</span>
                    <span>2 · 3</span>
                    <strong className="lp-g-good">2,25</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="lp-phone">
              <div className="lp-phone-head">
                <Smartphone size={11} />
                <span>Prüfungen</span>
              </div>
              <div className="lp-phone-body">
                <div className="lp-phone-item">
                  <span>[Ph] 2. SA</span>
                  <strong>11.12.</strong>
                </div>
                <div className="lp-phone-item">
                  <span>[We] Test</span>
                  <strong>10.12.</strong>
                </div>
                <div className="lp-phone-item">
                  <span>[E] SA</span>
                  <strong>16.12.</strong>
                </div>
                <div className="lp-phone-status">Vorrückung: Sicher</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DIREKT-EINSTIEGS-BALKEN (#0e3b68) */}
      <section className="lp-entry-bar">
        <div className="lp-container lp-entry-inner">
          <span>
            Du nutzt bereits eine andere Noten-App, einen Schulkalender oder hast einen Eltern-Code?
          </span>
          <button type="button" className="lp-btn-accent" onClick={() => goApp('student')}>
            Jetzt wechseln / App öffnen
          </button>
        </div>
      </section>

      {/* 4. UNTERSTÜTZTE SCHULARTEN & RECHENLOGIK (#ffffff) */}
      <section id="schularten" className="lp-section lp-bg-white">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>Passend für alle bayerischen Schularten</h2>
            <p>
              Vorkonfigurierte Gewichtungsregeln, Vorrückungsgrenzen und eine integrierte „Was-wäre-wenn“-Wunschnoten-Simulation für deinen Schulalltag.
            </p>
          </div>

          <div className="lp-school-table-wrap">
            <table className="lp-school-table">
              <thead>
                <tr>
                  <th style={{ width: '28%' }}>Schulart</th>
                  <th style={{ width: '20%' }}>System &amp; Gewichtung</th>
                  <th>Unterstützte Zweige &amp; Rechenlogik</th>
                </tr>
              </thead>
              <tbody>
                {SCHOOL_TYPES_LIST.map((row) => (
                  <tr key={row.name}>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    <td className="num">{row.scale}</td>
                    <td>{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. FUNKTIONS- & MODUL-RASTER (#15528d) */}
      <section id="module" className="lp-section lp-bg-blue">
        <div className="lp-container">
          <div className="lp-section-head lp-head-light">
            <h2>Alle Funktionen für deinen Schulalltag</h2>
            <p>
              Klar strukturiert, schnell bedienbar am PC, Tablet und Smartphone — ohne überladene Menüs.
            </p>
          </div>

          <div className="lp-module-grid">
            {MODULE_GRID.map((mod) => {
              const Icon = mod.icon;
              return (
                <div key={mod.title} className="lp-module-card">
                  <div className="lp-module-icon">
                    <Icon size={20} strokeWidth={1.75} />
                  </div>
                  <h3>{mod.title}</h3>
                  <p>{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SO EINFACH GEHT DER EINSTIEG & WECHSEL (#f4f6f9) */}
      <section id="einstieg" className="lp-section lp-bg-gray">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>So einfach geht der Einstieg &amp; Wechsel</h2>
            <p>In drei klaren Schritten von der bestehenden App oder dem ersten Fach zur vollen Übersicht.</p>
          </div>

          <div className="lp-steps-grid">
            <div className="lp-step-card">
              <div className="lp-step-num">1</div>
              <h3>Schulart &amp; Rolle wählen</h3>
              <p>
                Als Schüler/in starten, bestehende Noten aus einer anderen App importieren oder als Elternteil per 6-stelligem Code verknüpfen.
              </p>
            </div>
            <div className="lp-step-card">
              <div className="lp-step-num">2</div>
              <h3>Fächer, Kalender &amp; Scans anlegen</h3>
              <p>
                Noten übernehmen, iCal-Feed (WebUntis, Eltern-Portal, Schulmanager) verbinden und abgelegte Prüfungen hochladen.
              </p>
            </div>
            <div className="lp-step-card">
              <div className="lp-step-num">3</div>
              <h3>Schnitt live verfolgen</h3>
              <p>
                Jederzeit am Handy, iPad oder PC prüfen, wo du stehst und welche Note du in der nächsten Schulaufgabe brauchst.
              </p>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <button type="button" className="lp-btn-accent" onClick={() => goApp('student')}>
              Jetzt kostenlos starten
            </button>
          </div>
        </div>
      </section>

      {/* 7. PORTAL- & DATENIMPORT-SEKTION (#ffffff) */}
      <section id="import" className="lp-section lp-bg-white">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>Reibungsloser Umzug &amp; Portal-Anbindung</h2>
            <p>Bestehende Daten müssen nicht neu abgetippt werden.</p>
          </div>

          <div className="lp-check-list">
            <div className="lp-check-item">
              <div className="lp-check-icon">
                <Check size={18} strokeWidth={2.5} />
              </div>
              <div>
                <h3>Einfacher Umzug aus anderen Noten-Apps &amp; Tabellen</h3>
                <p>
                  CSV-, JSON- oder Screenshot-Import deiner bisherigen Fächer und Noten in Sekunden — inklusive Spaltenzuordnung und sicherer Zusammenführung.
                </p>
              </div>
            </div>

            <div className="lp-check-item">
              <div className="lp-check-icon">
                <Check size={18} strokeWidth={2.5} />
              </div>
              <div>
                <h3>Kompatibel mit Schulmanager Online, WebUntis &amp; Eltern-Portal</h3>
                <p>
                  Mehrere iCal-Feeds lassen sich automatisch zusammenführen und deduplizieren; für die Schulmanager-Klassenarbeiten steht zusätzlich ein Screenshot- &amp; Text-Import bereit.
                </p>
              </div>
            </div>

            <div className="lp-check-item">
              <div className="lp-check-icon">
                <Check size={18} strokeWidth={2.5} />
              </div>
              <div>
                <h3>Flexibler Speicher &amp; Eltern-Zugriff</h3>
                <p>
                  Local-First direkt im Browser, optionaler Cloud-Sync über Discord/Google und geschützter Lese-Modus für Eltern per 6-stelligem Freigabecode.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. DATENSCHUTZ & SICHERHEIT (#15528d) */}
      <section id="datenschutz" className="lp-section lp-bg-blue">
        <div className="lp-container">
          <div className="lp-section-head lp-head-light">
            <h2>Deine Daten gehören dir</h2>
          </div>

          <div className="lp-privacy-grid">
            <div className="lp-privacy-card">
              <HardDrive size={22} strokeWidth={1.75} />
              <p>Local-First Prinzip – alle Noten bleiben auf Wunsch rein lokal auf deinem Gerät.</p>
            </div>
            <div className="lp-privacy-card">
              <Lock size={22} strokeWidth={1.75} />
              <p>Verschlüsselte Übertragung (HTTPS) und geschützte Cloud-Ablage für hochgeladene Scans.</p>
            </div>
            <div className="lp-privacy-card">
              <ShieldCheck size={22} strokeWidth={1.75} />
              <p>Kein Tracking, keine Werbung und keine Weitergabe von Schülerdaten an Dritte.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FOOTER (#f8fafc) */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-note">
            Unabhängiges Schülerprojekt – keine offizielle Plattform des Bayerischen Staatsministeriums für Unterricht und Kultus.
          </div>
          <div className="lp-footer-links">
            <button type="button" onClick={() => setInfoDialog('privacy')}>
              Datenschutz
            </button>
            <button type="button" onClick={() => goApp('student')}>
              App öffnen
            </button>
            <button type="button" onClick={() => setInfoDialog('hints')}>
              Hinweise
            </button>
          </div>
        </div>
      </footer>

      {infoDialog && (
        <div className="modal-backdrop" onClick={() => setInfoDialog(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="panel-title">
                {infoDialog === 'privacy' ? 'Datenschutz' : 'Hinweise zum Projekt'}
              </span>
              <button type="button" className="btn-sm" onClick={() => setInfoDialog(null)}>
                Schließen
              </button>
            </div>
            <div className="modal-body" style={{ fontSize: 12.5, lineHeight: 1.55, color: 'var(--text)' }}>
              {infoDialog === 'privacy' ? (
                <>
                  <p style={{ marginTop: 0 }}>
                    Der Bayerische Notenmanager verfolgt das Local-First-Prinzip: Ohne Account werden alle Noten und Einstellungen ausschließlich lokal im Browser gespeichert.
                  </p>
                  <p style={{ marginBottom: 0 }}>
                    Bei Nutzung eines optionalen Accounts oder Cloud-Syncs erfolgt die Übertragung verschlüsselt über HTTPS. Es werden keine Werbe-Tracker, Analyse-Skripte oder Datenweitergaben an Dritte eingesetzt.
                  </p>
                </>
              ) : (
                <>
                  <p style={{ marginTop: 0 }}>
                    Der Bayerische Notenmanager ist ein unabhängiges Schülerprojekt zur privaten Noten- und Terminverwaltung nach bayerischen Schulordnungen (RSO, GSO, FOBOSO, MSO, GrSO).
                  </p>
                  <p style={{ marginBottom: 0 }}>
                    Alle berechneten Durchschnitte, Vorrückungs-Checks und Zeugnisprognosen sind unverbindliche Orientierungshilfen. Maßgeblich sind stets die offiziellen Angaben deiner Schule.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
