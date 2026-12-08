import React from 'react';
import { ArrowRight, Calendar, FileCheck2, GraduationCap, ShieldCheck, Users } from 'lucide-react';

interface Props {
  onOpenApp: (role?: 'student' | 'parent') => void;
}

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

      <main className="container" style={{ maxWidth: 1080 }}>
        {/* Nüchterner Portal-Einstieg */}
        <section className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-body" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ maxWidth: 680 }}>
                <div className="form-label" style={{ color: 'var(--primary)', marginBottom: 4 }}>
                  Schulverwaltungs-Werkzeug für Bayern
                </div>
                <h1 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 600 }}>
                  Noten, Vorrückung & Prüfungen für alle bayerischen Schularten
                </h1>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
                  Übersichtliche Notenverwaltung mit bayerischer 2:1-Gewichtung (1–6 und 0–15 Punkte), automatischem Vorrückungs-Check, Kalender-Synchronisation, Leistungsnachweis-Scans und schreibgeschützter Eltern-Freigabe.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 210 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '10px 16px', fontSize: 14 }}
                  onClick={() => goApp('student')}
                >
                  <span>Notenmanager öffnen</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  style={{ padding: '8px 14px' }}
                  onClick={() => goApp('parent')}
                >
                  <Users size={14} /> Als Elternteil öffnen (Code)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4 kompakte Informationsblöcke im Verwaltungs-Grid */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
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
              <GraduationCap size={16} strokeWidth={1.5} /> Alle bayerischen Schularten
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Unterstützt Realschule (RSO), Gymnasium Mittel- & Oberstufe Q12/Q13 (GSO, 0–15 Punkte), FOS/BOS (FOBOSO), Mittelschule (MSO), Grundschule (GrSO) sowie Berufsschule & Wirtschaftsschule.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <FileCheck2 size={16} strokeWidth={1.5} /> Gewichtung & Leistungsnachweise
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Getrennte Erfassung von großen (2×) und kleinen (1×) Leistungsnachweisen, Kipp-Warnungen, Was-wäre-wenn-Simulation sowie Kamera-Scan-Ablage für Schulaufgaben und Exen.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <Calendar size={16} strokeWidth={1.5} /> Kalender & Termine (iCal)
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Anbindung an Schulmanager Online, WebUntis oder das Eltern-Portal per iCal-Link (.ics), ergänzt um Wochen-Stundenplan, Hausaufgaben-Planer und Web-Push-Erinnerungen.
            </p>
          </div>

          <div style={{ background: 'var(--surface)', padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              <ShieldCheck size={16} strokeWidth={1.5} /> Datenschutz & Eltern-Freigabe
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              Keine Werbung, kein Tracking. Nutzbar im Demo-Modus im Browser oder mit kostenlosem Account auf deutschem Server inklusive schreibgeschützter 6-stelliger Eltern-Freigabe.
            </p>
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
            maxWidth: 1080,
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
