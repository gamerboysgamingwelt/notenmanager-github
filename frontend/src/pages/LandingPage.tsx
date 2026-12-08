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
            style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', background: '#fff' }}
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

      <main className="container" style={{ maxWidth: 1060 }}>
        {/* 1. Sachlicher Portal-Einstieg ohne KI-Illustrationen */}
        <section className="panel" style={{ marginBottom: 14, borderLeft: '3px solid var(--primary)' }}>
          <div
            className="panel-body"
            style={{
              padding: '18px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 20,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ maxWidth: 680 }}>
              <div className="form-label" style={{ color: 'var(--primary)', marginBottom: 4 }}>
                Noten- & Schulportal für Bayern
              </div>
              <h1 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 600, lineHeight: 1.3 }}>
                Alle Noten, Vorrückungsregeln, Termine und Scans an einem Ort.
              </h1>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5, lineHeight: 1.5 }}>
                Der <strong>Bayern Notenmanager</strong> berechnet Fächer- und Gesamtschnitte nach bayerischen Schulordnungen (RSO, GSO, FOBOSO, MSO, GrSO), verbindet sich per iCal mit Schulmanager Online oder WebUntis und bietet eine schreibgeschützte Eltern-Freigabe.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 220 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '9px 16px', fontSize: 13.5 }}
                onClick={() => goApp('student')}
              >
                <span>Notenmanager öffnen</span>
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                style={{ padding: '8px 14px', fontSize: 13 }}
                onClick={() => goApp('parent')}
              >
                <Users size={14} /> Eltern-Ansicht (Code eingeben)
              </button>
            </div>
          </div>
        </section>

        {/* 2. Kompakte 4-Spalten-Funktionsleiste mit 1px-Trennlinien */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 1,
            background: 'var(--border)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            marginBottom: 14,
            overflow: 'hidden',
          }}
        >
          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <FileCheck2 size={15} strokeWidth={1.5} /> Noten & Vorrückung
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Getrennte Spalten für große (2×) und kleine (1×) Leistungsnachweise, KIPPT-Hinweise an der `,50`-Grenze sowie automatische Versetzungsprüfung.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <Calendar size={15} strokeWidth={1.5} /> Schulkalender (iCal)
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Synchronisiert Schulmanager Online, WebUntis oder Eltern-Portal per iCal-Link (.ics), zeigt Prüfungen und erinnert per Web-Push.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <Calculator size={15} strokeWidth={1.5} /> Simulation & Rechner
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Gestrichelte Simulations-Noten, Wunsch-Noten-Rechner pro Fach und bayerischer Abschlussprüfungs- bzw. Abitur-Rechner.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <ShieldCheck size={15} strokeWidth={1.5} /> Scans & Eltern-Code
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Komprimierte Ablage für Schulaufgaben & Exen (Kamera/PDF) sowie 6-stelliger, jederzeit widerrufbarer Lese-Code für Eltern.
            </p>
          </div>
        </section>

        {/* 3. Schüler & Eltern nebeneinander */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 12,
            marginBottom: 14,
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
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Zwischenbericht-Scanner (PDF / OCR) & Smart Text-Import</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Auf Handy (PWA) und Desktop synchron</div>
            </div>
          </div>

          <div className="panel" style={{ borderLeft: '3px solid var(--good)' }}>
            <div className="panel-header">
              <span className="panel-title">
                <Users size={15} strokeWidth={1.5} /> Für Eltern
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Mehrere Kinder über 6-stellige Kopplungscodes verknüpfen</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Schreibgeschützter Überblick ohne Risiko für Originalnoten</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Optionaler Zugriff auf freigegebene Leistungsnachweis-Scans</div>
              <div><CheckCircle2 size={13} style={{ color: 'var(--good)', verticalAlign: 'middle', marginRight: 6 }} />Eigene lokale Was-wäre-wenn-Simulation</div>
            </div>
          </div>
        </section>

        {/* 4. Unterstützte bayerische Schularten */}
        <section className="panel" style={{ marginBottom: 14 }}>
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
            maxWidth: 1060,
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
