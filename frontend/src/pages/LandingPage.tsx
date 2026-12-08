import React from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';

interface Props {
  onOpenApp: (role?: 'student' | 'parent') => void;
}

const SCHOOL_ROWS = [
  ['Realschule (RSO)', 'Noten 1–6', 'WPFG I, II, IIIa, IIIb · 2:1 Gewichtung · Abschlussprüfung 10. Kl.'],
  ['Gymnasium Mittelstufe (GSO)', 'Noten 1–6', 'NTG, SG, WSG, MuG · 2:1 Gewichtung · Vorrückungs-Check'],
  ['Gymnasium Oberstufe Q12/Q13', '0–15 Punkte', 'Unterpunktungs-Warnung (< 5 Pkt.) · Abiturnoten-Prognose (1,0–4,0)'],
  ['FOS / BOS (FOBOSO)', '0–15 Punkte', 'Technik, Wirtschaft, Sozialwesen, Gestaltung · Fachabitur-/Abitur-Prognose'],
  ['Mittelschule (MSO)', 'Noten 1–6', 'Regelklasse & M-Zug · Quali- & Mittlere-Reife-Rechner'],
  ['Grundschule (GrSO)', 'Noten 1–6', 'Probearbeiten & Übertritts-Schnitt-Rechner (D / M / HSU)'],
  ['Berufs- & Wirtschaftsschule', 'Noten 1–6', 'Lernfelder & allgemeinbildende Fächer mit freier Gewichtung'],
];

export const LandingPage: React.FC<Props> = ({ onOpenApp }) => {
  const hasLocalData = Boolean(
    localStorage.getItem('notenmanager_profiles_v1') || localStorage.getItem('rsnm_theme')
  );
  const appUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_APP_URL;

  const goApp = (role: 'student' | 'parent' = 'student') => {
    if (appUrl) {
      window.location.href = role === 'parent' ? `${appUrl}?role=parent` : appUrl;
      return;
    }
    onOpenApp(role);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img
            src="/logo.png"
            alt="Bayern Notenmanager"
            style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', background: '#fff' }}
          />
          <span>Bayern Notenmanager</span>
        </div>
        <div className="topbar-actions">
          {hasLocalData && (
            <button type="button" className="topbar-btn active" onClick={() => goApp('student')}>
              Direkt zu deinen Noten
            </button>
          )}
          <button type="button" className="topbar-btn" onClick={() => goApp('parent')}>
            Eltern-Ansicht
          </button>
          <button type="button" className="topbar-btn active" onClick={() => goApp('student')}>
            Notenmanager öffnen
          </button>
        </div>
      </header>
      <div className="bavaria-strip" aria-hidden="true" />

      <main className="container" style={{ maxWidth: 1120 }}>
        {/* 1. Hero: Worum geht es? */}
        <section className="panel" style={{ marginBottom: 16 }}>
          <div
            className="panel-body"
            style={{
              padding: 24,
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.35fr) minmax(240px, 0.85fr)',
              gap: 24,
              alignItems: 'center',
            }}
          >
            <div>
              <div className="form-label" style={{ color: 'var(--primary)', marginBottom: 6 }}>
                Das digitale Noten- & Schulportal für Bayern
              </div>
              <h1 style={{ margin: '0 0 10px', fontSize: 25, fontWeight: 600, lineHeight: 1.25 }}>
                Alle Noten, Vorrückung, Prüfungen & Scans an einem Ort.
              </h1>
              <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.55 }}>
                Der <strong>Bayern Notenmanager</strong> hilft Schülerinnen, Schülern und Eltern in Bayern, den aktuellen Leistungsstand jederzeit realistisch im Blick zu behalten — nach den offiziellen bayerischen Gewichtungs- und Vorrückungsregeln, werbefrei und datensparsam.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '10px 18px', fontSize: 14 }}
                  onClick={() => goApp('student')}
                >
                  <span>Notenmanager öffnen</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  style={{ padding: '10px 16px', fontSize: 13.5 }}
                  onClick={() => goApp('parent')}
                >
                  <Users size={15} /> Eltern-Ansicht (Code eingeben)
                </button>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden', background: 'var(--surface-alt)' }}>
              <img
                src="/assets/hero-mascot.jpg"
                alt="Bayern Notenmanager Übersicht"
                style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }}
              />
            </div>
          </div>
        </section>

        {/* 2. Module im Überblick (wie Schulmanager-Online Funktionsblöcke) */}
        <section style={{ marginBottom: 16 }}>
          <div className="form-label" style={{ marginBottom: 8 }}>
            Die wichtigsten Module im Überblick
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(245px, 1fr))',
              gap: 12,
            }}
          >
            <div className="panel">
              <img
                src="/assets/feature-grades.jpg"
                alt="Notenberechnung"
                style={{ width: '100%', height: 130, objectFit: 'cover', borderBottom: '1px solid var(--border)', display: 'block' }}
              />
              <div className="panel-body">
                <div className="panel-title" style={{ marginBottom: 6 }}>
                  <FileCheck2 size={15} strokeWidth={1.5} /> Noten & Vorrückungs-Check
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Getrennte Erfassung von großen (2×) und kleinen (1×) Leistungsnachweisen, KIPPT-Hinweise an der `,50`-Grenze sowie automatische RSO-, GSO- und FOBOSO-Versetzungsprüfung.
                </p>
              </div>
            </div>

            <div className="panel">
              <img
                src="/assets/feature-calendar.jpg"
                alt="Kalender und Termine"
                style={{ width: '100%', height: 130, objectFit: 'cover', borderBottom: '1px solid var(--border)', display: 'block' }}
              />
              <div className="panel-body">
                <div className="panel-title" style={{ marginBottom: 6 }}>
                  <Calendar size={15} strokeWidth={1.5} /> Schulkalender & Erinnerungen
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Synchronisiert Schulmanager Online, WebUntis oder das Eltern-Portal per iCal-Link (.ics), zeigt anstehende Prüfungen und erinnert rechtzeitig per Web-Push.
                </p>
              </div>
            </div>

            <div className="panel">
              <img
                src="/assets/feature-simulator.jpg"
                alt="Simulation und Rechner"
                style={{ width: '100%', height: 130, objectFit: 'cover', borderBottom: '1px solid var(--border)', display: 'block' }}
              />
              <div className="panel-body">
                <div className="panel-title" style={{ marginBottom: 6 }}>
                  <Calculator size={15} strokeWidth={1.5} /> Simulation & Prüfungsrechner
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Teste risikofrei mit gestrichelten Simulations-Noten, berechne deine Wunsch-Note für die nächste Schulaufgabe und plane deine Abschluss- oder Abiturnote.
                </p>
              </div>
            </div>

            <div className="panel">
              <img
                src="/assets/feature-scanner.jpg"
                alt="Scan-Ablage"
                style={{ width: '100%', height: 130, objectFit: 'cover', borderBottom: '1px solid var(--border)', display: 'block' }}
              />
              <div className="panel-body">
                <div className="panel-title" style={{ marginBottom: 6 }}>
                  <ShieldCheck size={15} strokeWidth={1.5} /> Leistungsnachweis-Scans & Eltern-Code
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Fotografiere Schulaufgaben & Exen direkt am Handy (mit Schwarz-Weiß-Kontrastfilter) und teile deinen Notenstand schreibgeschützt per 6-stelligem Code mit deinen Eltern.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Für Schüler & Eltern */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="panel" style={{ borderLeft: '3px solid var(--primary)' }}>
            <div className="panel-header">
              <span className="panel-title">
                <GraduationCap size={15} strokeWidth={1.5} /> Für Schülerinnen & Schüler
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Schnell-Eingabe („+“) direkt in der Fachzeile</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Wochen-Stundenplan, Hausaufgaben & Ferienkalender Bayern</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Zwischenbericht-Scanner (PDF / Foto-OCR) & Smart Text-Import</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Auf allen Geräten synchron (Handy-PWA & Desktop)</div>
            </div>
          </div>

          <div className="panel" style={{ borderLeft: '3px solid var(--good)' }}>
            <div className="panel-header">
              <span className="panel-title">
                <Users size={15} strokeWidth={1.5} /> Für Eltern
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Mehrere Kinder über 6-stellige Freigabe-Codes verknüpfen</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Schreibgeschützter Überblick — keine versehentlichen Änderungen</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Optionaler Zugriff auf abgelegte Schulaufgaben-Scans</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Eigene lokale Was-wäre-wenn-Simulation für die nächste Prüfung</div>
            </div>
          </div>
        </section>

        {/* 4. Unterstützte bayerische Schularten */}
        <section className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-header">
            <span className="panel-title">Unterstützte bayerische Schularten & Notensysteme</span>
          </div>
          <div className="table-wrap">
            <table className="subject-table">
              <thead>
                <tr>
                  <th>Schulart</th>
                  <th style={{ width: 120 }}>System</th>
                  <th>Besonderheiten</th>
                </tr>
              </thead>
              <tbody>
                {SCHOOL_ROWS.map(([name, sys, desc]) => (
                  <tr key={name}>
                    <td style={{ fontWeight: 600 }}>{name}</td>
                    <td className="num">{sys}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border)',
          background: 'var(--surface)',
          padding: '14px 16px',
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span>
            Bayern Notenmanager — unabhängiges, nicht-kommerzielles Schülerprojekt (keine offizielle Seite des Bayerischen Staatsministeriums für Unterricht und Kultus).
          </span>
          <span>Kontakt: notenmanager@ichbingamerboy.de</span>
        </div>
      </footer>
    </div>
  );
};
