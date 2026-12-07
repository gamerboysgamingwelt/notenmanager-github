import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { SchoolTypeConfig } from '../lib/schoolSystems';

interface Props {
  schoolCfg: SchoolTypeConfig;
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
  ['4 Pkt.', '4−', 'Unterpunktung!'],
  ['3–1 Pkt.', '5', 'mangelhaft (Defizit)'],
  ['0 Pkt.', '6', 'ungenügend (Sperre!)'],
];

const BAVARIA_HOLIDAYS_26_27 = [
  ['Herbstferien', '02.11.2026 – 06.11.2026'],
  ['Buß- und Bettag', '18.11.2026 (unterrichtsfrei)'],
  ['Weihnachtsferien', '24.12.2026 – 08.01.2027'],
  ['Frühjahrsferien (Fasching)', '08.02.2027 – 12.02.2027'],
  ['Osterferien', '22.03.2027 – 02.04.2027'],
  ['Pfingstferien', '18.05.2027 – 28.05.2027'],
  ['Sommerferien', '02.08.2027 – 13.09.2027'],
];

export const InfoModal: React.FC<Props> = ({ schoolCfg, onClose }) => {
  const [tab, setTab] = useState<'rules' | 'points' | 'holidays'>('rules');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <BookOpen size={15} /> Bayern-Schul-Guide ({schoolCfg.regulation})
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
          {(
            [
              ['rules', 'Noten & Vorrückung'],
              ['points', '0–15 Punkte-Tabelle'],
              ['holidays', 'Ferien Bayern 26/27'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              style={{
                flex: 1,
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

        <div className="modal-body" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
          {tab === 'rules' && (
            <>
              <div>
                <strong>1. Gewichtung (Groß : Klein = 2 : 1)</strong>
                <p style={{ margin: '4px 0 8px', color: 'var(--text-muted)' }}>
                  In Schulaufgabenfächern zählt der Schnitt der <strong>Schulaufgaben doppelt</strong> gegenüber dem Schnitt der kleinen Leistungsnachweise (Kurzarbeiten, Stegreifaufgaben/Exen, Abfragen, Referate). In Fächern ohne Schulaufgaben zählen alle kleinen Leistungsnachweise 1-fach.
                </p>
              </div>
              <div>
                <strong>2. Die „,50“-Regel in Bayern</strong>
                <p style={{ margin: '4px 0 8px', color: 'var(--text-muted)' }}>
                  Bei genau <code>x,50</code> gibt es in Bayern <strong>keine</strong> automatische Rundung — die Lehrkraft entscheidet nach pädagogischem Ermessen (Tendenz, Schulaufgaben-Leistung). Deshalb markiert der Notenmanager knappe Schnitte (<code>x,45–x,55</code>) mit <strong>KIPPT</strong>.
                </p>
              </div>
              <div>
                <strong>3. Vorrückung & Notenausgleich (RSO / GSO)</strong>
                <p style={{ margin: '4px 0 8px', color: 'var(--text-muted)' }}>
                  Mit einer <code>5</code> in einem Vorrückungsfach ist die Vorrückung noch sicher. Bei <strong>2× Note 5</strong> oder <strong>1× Note 6</strong> ist die Vorrückung gefährdet — unter bestimmten Voraussetzungen ist ein Notenausgleich möglich (z. B. mindestens 1× Note 1 oder 2× Note 2 in anderen Vorrückungsfächern; nicht bei Note 6 in Deutsch).
                </p>
              </div>
              <div>
                <strong>4. Übertritt nach der 4. Klasse (GrSO)</strong>
                <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
                  Maßgeblich ist der Schnitt aus <strong>Deutsch, Mathematik und HSU</strong>: Gymnasium bis <code>2,33</code>, Realschule bis <code>2,66</code>, ab <code>3,00</code> Mittelschule (oder Probeunterricht).
                </p>
              </div>
            </>
          )}

          {tab === 'points' && (
            <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th>Notenpunkte</th>
                  <th>Note</th>
                  <th>Bedeutung (Oberstufe / FOS / BOS)</th>
                </tr>
              </thead>
              <tbody>
                {POINTS_TABLE.map(([pts, note, desc]) => (
                  <tr key={pts}>
                    <td className="num" style={{ fontWeight: 700 }}>{pts}</td>
                    <td className="num">{note}</td>
                    <td style={{ color: pts.startsWith('0') || pts.startsWith('3') || pts.startsWith('4') ? 'var(--bad)' : 'var(--text-muted)' }}>
                      {desc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'holidays' && (
            <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th>Ferien (Bayern 2026/2027)</th>
                  <th style={{ textAlign: 'right' }}>Zeitraum</th>
                </tr>
              </thead>
              <tbody>
                {BAVARIA_HOLIDAYS_26_27.map(([name, dates]) => (
                  <tr key={name}>
                    <td style={{ fontWeight: 600 }}>{name}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{dates}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-primary" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
