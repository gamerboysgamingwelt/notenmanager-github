import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  Calendar,
  Compass,
  Database,
  FileText,
  FlaskConical,
  HelpCircle,
  Users,
  X,
} from 'lucide-react';
import { BAVARIA_HOLIDAYS } from '../lib/portals';
import { SchoolTypeConfig } from '../lib/schoolSystems';

export type HelpTab = 'guide' | 'symbols' | 'rules' | 'holidays';

interface Props {
  schoolCfg: SchoolTypeConfig;
  initialTab?: HelpTab;
  onStartTour: () => void;
  onOpenImportHub: () => void;
  onClose: () => void;
}

const POINTS_TABLE = [
  ['15 Pkt.', '1+', 'sehr gut'],
  ['14 Pkt.', '1', 'sehr gut'],
  ['13 Pkt.', '1−', 'sehr gut'],
  ['12 Pkt.', '2+', 'gut'],
  ['11 Pkt.', '2', 'gut'],
  ['10 Pkt.', '2−', 'gut'],
  ['9 Pkt.', '3+', 'befriedigend'],
  ['8 Pkt.', '3', 'befriedigend'],
  ['7 Pkt.', '3−', 'befriedigend'],
  ['6 Pkt.', '4+', 'ausreichend'],
  ['5 Pkt.', '4', 'ausreichend'],
  ['4 Pkt.', '4−', 'Unterpunktung / Defizit!'],
  ['3–1 Pkt.', '5', 'mangelhaft (Defizit)'],
  ['0 Pkt.', '6', 'ungenügend (Sperre!)'],
];

export const HelpCenterModal: React.FC<Props> = ({
  schoolCfg,
  initialTab = 'guide',
  onStartTour,
  onOpenImportHub,
  onClose,
}) => {
  const [tab, setTab] = useState<HelpTab>(initialTab);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Hilfe & Erklärungen"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="panel-title">
            <HelpCircle size={15} /> Hilfe, Regeln &amp; Erklärungen ({schoolCfg.shortName} · {schoolCfg.regulation})
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
          {(
            [
              ['guide', 'Funktionen erklärt'],
              ['symbols', 'Symbole & Abkürzungen'],
              ['rules', 'Bayern-Regeln & Punkte'],
              ['holidays', 'Ferien 26/27'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              style={{
                flex: '1 1 130px',
                border: 'none',
                borderRadius: 0,
                borderRight: '1px solid var(--border)',
                background: tab === k ? 'var(--surface)' : 'var(--surface-alt)',
                color: tab === k ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: tab === k ? 700 : 500,
              }}
              onClick={() => setTab(k)}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="modal-body" style={{ fontSize: 12.5, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tab === 'guide' && (
            <>
              <div style={{ color: 'var(--text-muted)' }}>
                Hier siehst du auf einen Blick, was jedes Werkzeug im <strong>Bayerischen Notenmanager</strong> macht und wie du schnell startest:
              </div>

              <div className="sm-hub-grid">
                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <BookOpen size={15} />
                    <strong>1. Fächer, Schnitte &amp; Detail-Rechenweg</strong>
                  </div>
                  <p>
                    Klicke auf einen <strong>Fachnamen</strong> in der Tabelle, um den exakten Rechenweg Schritt für Schritt zu sehen. Mit <strong>+</strong> direkt in der Zeile trägst du neue Noten in 3 Sekunden ein.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <FlaskConical size={15} />
                    <strong>2. „Was-wäre-wenn“-Simulation</strong>
                  </div>
                  <p>
                    Schalte oben <strong>Was-wäre-wenn</strong> ein. Alle danach über <strong>+</strong> eingetragenen Noten sind gestrichelt markiert und ändern nichts an deinen echten Daten — perfekt zum Testen vor Schulaufgaben.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <Calculator size={15} />
                    <strong>3. Wunschnoten- &amp; Abschluss-Rechner</strong>
                  </div>
                  <p>
                    Der <strong>Wunschnoten-Rechner</strong> zeigt dir exakt, welche Note du in der nächsten Prüfung für dein Wunschziel brauchst. Der <strong>Abschluss-Rechner</strong> rechnet Fortgang &amp; Prüfung nach Bayern-Regel zusammen.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <Database size={15} />
                    <strong>4. Import-Center &amp; Schulportale</strong>
                  </div>
                  <p>
                    Egal ob <strong>WebUntis, Schulmanager, Eltern-Portal, bycs, IServ, Excel/CSV</strong> oder Screenshot aus dem Klassenchat: Im <strong>Import-Center</strong> findest du das passende Werkzeug.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <Calendar size={15} />
                    <strong>5. Stundenplan, Hausaufgaben &amp; Termine</strong>
                  </div>
                  <p>
                    Unter <strong>Stundenplan &amp; Aufgaben</strong> pflegst du deinen Wochenplan mit Räumen und Fälligkeiten — funktioniert sowohl mit Konto als auch lokal im Browser.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <Users size={15} />
                    <strong>6. Geschützte Eltern-Freigabe</strong>
                  </div>
                  <p>
                    Erstelle unter <strong>Eltern &amp; Freigabe</strong> einen 6-stelligen Code. Eltern sehen damit deinen aktuellen Stand im Nur-Lese-Modus, können aber keine Noten versehentlich ändern.
                  </p>
                </div>

                <div className="sm-help-card">
                  <div className="sm-help-head">
                    <FileText size={15} />
                    <strong>7. Prüfungs-Scans &amp; Archiv</strong>
                  </div>
                  <p>
                    Unter <strong>Prüfungs-Scans</strong> fotografierst du zurückgegebene Schulaufgaben oder Exen ab und verknüpfst sie direkt mit der jeweiligen Note.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn-sm btn-primary"
                  onClick={() => {
                    onClose();
                    onStartTour();
                  }}
                >
                  <Compass size={13} /> Interaktive Bildschirm-Tour starten
                </button>
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => {
                    onClose();
                    onOpenImportHub();
                  }}
                >
                  <Database size={13} /> Import-Center öffnen
                </button>
              </div>
            </>
          )}

          {tab === 'symbols' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="sm-symbol-row">
                <span className="badge badge-primary">X</span>
                <div>
                  <strong>Vorrückungsfach</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    Dieses Fach zählt offiziell für das Bestehen der Jahrgangsstufe bzw. das Vorrücken nach {schoolCfg.regulation}. Fächer ohne X (z. B. je nach Schulart Sport) fließen nur in den Gesamtschnitt ein, wenn du oben „Alle Fächer“ auswählst.
                  </div>
                </div>
              </div>

              <div className="sm-symbol-row">
                <span className="kippe-tag" style={{ marginLeft: 0 }}>KIPPT</span>
                <div>
                  <strong>Knapp an der Rundungsgrenze (,45 – ,55)</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    Bei genau <code>x,50</code> gibt es in Bayern <strong>keine</strong> automatische Rundung. Die Lehrkraft entscheidet nach pädagogischem Ermessen (Tendenz &amp; Schulaufgaben). Ein Klick auf KIPPT zeigt dir sofort, welche kleine Note das Fach sicher dreht.
                  </div>
                </div>
              </div>

              <div className="sm-symbol-row">
                <span className="badge">2:1 / 1-fach</span>
                <div>
                  <strong>Gewichtungs-Regel des Fachs</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    <strong>2:1</strong> bedeutet: Der Durchschnitt aller großen Leistungsnachweise (Schulaufgaben / Klausuren) zählt doppelt gegenüber dem Durchschnitt aller kleinen Leistungsnachweise (Exen, Kurzarbeiten, Mündlich). <strong>1-fach</strong> bedeutet: Alle kleinen Leistungsnachweise zählen einfach.
                  </div>
                </div>
              </div>

              <div className="sm-symbol-row">
                <span className="badge">SA · KA · EX · MDL</span>
                <div>
                  <strong>Abkürzungen auf den Noten-Chips</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    <strong>SA</strong> = Schulaufgabe / Klausur · <strong>KA</strong> = Kurzarbeit · <strong>EX</strong> = Stegreifaufgabe (Ex) · <strong>MDL</strong> = Abfrage / Mündlich · <strong>PRJ</strong> = Projekt / Referat. Die kleine Zahl wie <code>2×</code> zeigt das Gewicht innerhalb der Gruppe.
                  </div>
                </div>
              </div>

              <div className="sm-symbol-row">
                <span className="badge">{schoolCfg.regulation}</span>
                <div>
                  <strong>Bayerische Schulordnung ({schoolCfg.name})</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    <strong>RSO</strong> = Realschulordnung · <strong>GSO</strong> = Gymnasialschulordnung · <strong>FOBOSO</strong> = FOS/BOS · <strong>MSO</strong> = Mittelschule · <strong>WSO</strong> = Wirtschaftsschule · <strong>GrSO</strong> = Grundschule. Du kannst deine Schulart jederzeit oben links über den Schulart-Button wechseln.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'rules' && (
            <>
              <div>
                <strong>1. Berechnung im Fach (2:1 vs. 1-fach)</strong>
                <p style={{ margin: '4px 0 8px', color: 'var(--text-muted)' }}>
                  Zuerst werden die <strong>großen</strong> und die <strong>kleinen</strong> Leistungsnachweise getrennt gemittelt (jeweils nach ihren Einzelgewichten wie 0,5×, 1× oder 2×). Bei <code>2:1</code> gilt: <code>(Ø Groß × 2 + Ø Klein × 1) ÷ 3</code>. Gibt es nur kleine Noten, zählt deren einfacher Schnitt.
                </p>
              </div>
              <div>
                <strong>2. Vorrückung &amp; Notenausgleich (RSO / GSO)</strong>
                <p style={{ margin: '4px 0 8px', color: 'var(--text-muted)' }}>
                  Mit einer <code>5</code> in einem Vorrückungsfach ist die Vorrückung meist noch sicher. Bei <strong>2× Note 5</strong> oder <strong>1× Note 6</strong> ist sie gefährdet — unter bestimmten Voraussetzungen ist Notenausgleich möglich (z. B. 1× Note 1 oder 2× Note 2 in anderen Vorrückungsfächern; nicht bei Note 6 in Deutsch).
                </p>
              </div>
              <div>
                <strong>3. Übertritt nach der 4. Klasse (GrSO)</strong>
                <p style={{ margin: '4px 0 10px', color: 'var(--text-muted)' }}>
                  Maßgeblich ist der Schnitt aus <strong>Deutsch, Mathematik und HSU</strong>: Gymnasium bis <code>2,33</code>, Realschule bis <code>2,66</code>, ab <code>3,00</code> Mittelschule (oder Probeunterricht).
                </p>
              </div>

              <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
                <thead>
                  <tr>
                    <th>Notenpunkte (0–15)</th>
                    <th>Note</th>
                    <th>Bedeutung (Oberstufe / FOS / BOS)</th>
                  </tr>
                </thead>
                <tbody>
                  {POINTS_TABLE.map(([pts, note, desc]) => (
                    <tr key={pts}>
                      <td className="num" style={{ fontWeight: 700 }}>{pts}</td>
                      <td className="num">{note}</td>
                      <td
                        style={{
                          color:
                            pts.startsWith('0') || pts.startsWith('3') || pts.startsWith('4')
                              ? 'var(--bad)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {tab === 'holidays' && (
            <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th>Ferien in Bayern (2026/2027)</th>
                  <th style={{ textAlign: 'right' }}>Zeitraum</th>
                </tr>
              </thead>
              <tbody>
                {BAVARIA_HOLIDAYS.map((h) => (
                  <tr key={h.name}>
                    <td style={{ fontWeight: 600 }}>{h.name}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{h.rangeLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Verstanden &amp; Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
