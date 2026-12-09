import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface Props {
  tab: 'datenschutz' | 'impressum';
  onClose: () => void;
}

export const LegalModal: React.FC<Props> = ({ tab, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={tab === 'datenschutz' ? 'Datenschutzerklärung (DSGVO)' : 'Impressum'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="panel-title">
            <ShieldCheck size={15} />{' '}
            {tab === 'datenschutz' ? 'Datenschutzerklärung (DSGVO)' : 'Impressum'}
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
          {tab === 'datenschutz' ? (
            <>
              <strong>1. Verantwortlicher</strong>
              <p style={{ margin: '4px 0 8px' }}>
                Bayern Notenmanager (notenmanager.ichbingamerboy.de) · Kontakt: notenmanager@ichbingamerboy.de
              </p>

              <strong>2. Gespeicherte Daten & Zweck (Art. 6 Abs. 1 lit. b DSGVO)</strong>
              <p style={{ margin: '4px 0 8px' }}>
                Es werden ausschließlich die von dir eingegebenen Account-Daten (Name, E-Mail, Passwort-Hash via bcrypt, Klasse, Schulart), deine Fächer, Noten sowie optional deine hinterlegten iCal-Links und Web-Push-Endpunkte in einer lokalen SQLite-Datenbank auf unserem Server in Deutschland gespeichert.
              </p>

              <strong>3. Keine Tracker & keine Drittanbieter-Cookies</strong>
              <p style={{ margin: '4px 0 8px' }}>
                Diese Web-App nutzt <strong>kein</strong> Google Analytics, keine Werbung und kein Tracking. Es wird ausschließlich ein technisch notwendiges HTTP-Only Session-Cookie (<code>rsnm_session</code>) für den Login verwendet. Der PDF-/Foto-Zwischenzeugnis-Scanner läuft vollständig lokal in deinem Browser.
              </p>

              <strong>4. Deine Rechte (Art. 15–20 DSGVO)</strong>
              <p style={{ margin: '4px 0 0' }}>
                Du kannst deine Daten jederzeit unter <em>Einstellungen → Backup</em> als JSON exportieren (Datenübertragbarkeit) und deinen gesamten Account samt aller Noten und Kalender-Links unter <em>Einstellungen → Profil → Account löschen</em> sofort und unwiderruflich löschen (Art. 17 DSGVO).
              </p>
            </>
          ) : (
            <>
              <strong>Angaben gemäß § 5 DDG</strong>
              <p style={{ margin: '4px 0 8px' }}>
                Privates, nicht-kommerzielles Schulprojekt: <strong>Bayern Notenmanager</strong>
                <br />
                Domain: notenmanager.ichbingamerboy.de
                <br />
                E-Mail: notenmanager@ichbingamerboy.de
              </p>
              <strong>Hinweis</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
                Unabhängiges Projekt — keine offizielle Anwendung des Bayerischen Staatsministeriums für Unterricht und Kultus oder von Schulmanager Online. Alle Berechnungen (RSO, GSO, FOBOSO, MSO, GrSO, BSO) erfolgen ohne Gewähr.
              </p>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-primary" onClick={onClose}>
            Verstanden
          </button>
        </div>
      </div>
    </div>
  );
};
