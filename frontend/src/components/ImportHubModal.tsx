import React from 'react';
import {
  Calendar,
  ClipboardPaste,
  Database,
  FileInput,
  FileScan,
  FileSpreadsheet,
  HardDriveDownload,
  X,
} from 'lucide-react';

interface Props {
  isLoggedIn: boolean;
  onOpenExamImport: () => void;
  onOpenAppImport: () => void;
  onOpenScanner: () => void;
  onOpenTextImport: () => void;
  onOpenCalendarSettings: () => void;
  onOpenBackup?: () => void;
  onClose: () => void;
}

export const ImportHubModal: React.FC<Props> = ({
  isLoggedIn,
  onOpenExamImport,
  onOpenAppImport,
  onOpenScanner,
  onOpenTextImport,
  onOpenCalendarSettings,
  onOpenBackup,
  onClose,
}) => {
  const options = [
    {
      id: 'app-import',
      icon: FileSpreadsheet,
      badge: 'Für bestehende Noten',
      title: 'Noten aus anderer App, CSV, Excel oder Screenshot',
      desc: 'Ideal zum Umziehen: Übernimm komplette Fächer & Noten aus Noten-Apps, Beste Schule, Schulmanager, WebUntis, Tabellen (CSV) oder JSON-Backups.',
      actionLabel: 'Noten-Import starten',
      onClick: () => {
        onClose();
        onOpenAppImport();
      },
    },
    {
      id: 'exam-import',
      icon: FileInput,
      badge: 'Für Prüfungstermine',
      title: 'Prüfungen & Schulaufgaben importieren',
      desc: 'Lies kommende Termine per Screenshot (Strg+V) oder kopiertem Text aus Schulmanager Online, WebUntis, Eltern-Portal, bycs/mebis oder dem Klassenchat aus.',
      actionLabel: 'Prüfungen einlesen',
      onClick: () => {
        onClose();
        onOpenExamImport();
      },
    },
    {
      id: 'calendar-ical',
      icon: Calendar,
      badge: 'Live-Synchronisation',
      title: 'Schulkalender automatisch verbinden (iCal)',
      desc: 'Verknüpfe einmalig deinen iCal-Link von WebUntis, Eltern-Portal, Schulmanager, IServ, bycs oder Google/Apple Kalender – Termine aktualisieren sich dann von selbst.',
      actionLabel: 'Portale & iCal einrichten',
      onClick: () => {
        onClose();
        onOpenCalendarSettings();
      },
    },
    {
      id: 'scanner',
      icon: FileScan,
      badge: 'Für Zeugnisse (PDF/Foto)',
      title: 'Zwischenbericht oder Zeugnis scannen (OCR)',
      desc: 'Fotografiere ein Zwischen- oder Jahreszeugnis oder lade eine PDF hoch. Die lokale Texterkennung erkennt Fächer und Noten automatisch im Browser.',
      actionLabel: 'Zeugnis-Scanner öffnen',
      onClick: () => {
        onClose();
        onOpenScanner();
      },
    },
    {
      id: 'text-import',
      icon: ClipboardPaste,
      badge: 'Schnelleingabe per Text',
      title: 'Smart Text-Import (Copy-Paste)',
      desc: 'Tipp oder füge Noten kompakt zeilenweise ein (z. B. „Mathe: SA 2, Ex 1, Mündlich 2“), um mehrere Fächer auf einmal anzulegen.',
      actionLabel: 'Text einfügen',
      onClick: () => {
        onClose();
        onOpenTextImport();
      },
    },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Import-Center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="panel-title">
            <Database size={15} /> Import-Center — Welches Werkzeug passt zu deinen Daten?
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Alle Importe arbeiten datensparsam direkt in deinem Browser oder deinem persönlichen Konto. Wähle einfach aus, was du übernehmen möchtest:
          </div>

          <div className="sm-hub-grid">
            {options.map((opt) => {
              const Icon = opt.icon;
              return (
                <div key={opt.id} className="sm-hub-card">
                  <div className="sm-hub-card-top">
                    <span className="sm-hub-icon">
                      <Icon size={17} strokeWidth={1.8} />
                    </span>
                    <span className="badge badge-primary">{opt.badge}</span>
                  </div>
                  <div className="sm-hub-title">{opt.title}</div>
                  <div className="sm-hub-desc">{opt.desc}</div>
                  <button
                    type="button"
                    className="btn-sm btn-primary"
                    style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
                    onClick={opt.onClick}
                  >
                    {opt.actionLabel}
                  </button>
                </div>
              );
            })}

            {isLoggedIn && onOpenBackup && (
              <div className="sm-hub-card">
                <div className="sm-hub-card-top">
                  <span className="sm-hub-icon">
                    <HardDriveDownload size={17} strokeWidth={1.8} />
                  </span>
                  <span className="badge">Sicherung</span>
                </div>
                <div className="sm-hub-title">JSON-Backup sichern &amp; wiederherstellen</div>
                <div className="sm-hub-desc">
                  Exportiere deinen gesamten Notenstand als JSON-Datei zur Archivierung oder spiele ein früheres Backup wieder ein.
                </div>
                <button
                  type="button"
                  className="btn-sm"
                  style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
                  onClick={() => {
                    onClose();
                    onOpenBackup();
                  }}
                >
                  Backup verwalten
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
