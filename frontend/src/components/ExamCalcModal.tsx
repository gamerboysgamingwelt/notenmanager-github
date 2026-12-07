import React, { useState } from 'react';
import { Award, X } from 'lucide-react';
import { getScaleColorClass, pointsToAbiGrade, SchoolTypeConfig } from '../lib/schoolSystems';
import { GradingScale } from '../types';

interface Props {
  scale: GradingScale;
  schoolCfg: SchoolTypeConfig;
  onClose: () => void;
}

export const ExamCalcModal: React.FC<Props> = ({ scale, schoolCfg, onClose }) => {
  const isPoints = scale === '0-15';
  const [fortgang, setFortgang] = useState<number>(isPoints ? 11 : 2);
  const [schriftlich, setSchriftlich] = useState<number>(isPoints ? 10 : 3);
  const [useOral, setUseOral] = useState(false);
  const [muendlich, setMuendlich] = useState<number>(isPoints ? 12 : 2);

  // RSO Bayern: Prüfungsnote = (schriftlich * 2 + mündlich) / 3 (wenn mündlich), Endnote = (Fortgang + Prüfung) / 2
  // Bei genau x,50 gibt in Bayern (RSO § 50) die Prüfungsnote den Ausschlag!
  const examVal = useOral ? (schriftlich * 2 + muendlich) / 3 : schriftlich;
  const combinedRaw = (fortgang + examVal) / 2;

  let finalGrade: number;
  if (isPoints) {
    finalGrade = Math.min(15, Math.max(0, Math.round(combinedRaw)));
  } else {
    const frac = combinedRaw % 1;
    if (Math.abs(frac - 0.5) < 0.001) {
      // Bei genau x,50 gibt die Prüfungsnote den Ausschlag
      finalGrade = examVal < fortgang ? Math.floor(combinedRaw) : Math.ceil(combinedRaw);
    } else {
      finalGrade = Math.min(6, Math.max(1, Math.round(combinedRaw)));
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <Award size={15} /> Abschlussprüfungs-Rechner ({schoolCfg.regulation})
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Berechnet deine offizielle bayerische Endnote aus <strong>Jahresfortgangsnote</strong> und <strong>Abschlussprüfung</strong> (1:1-Gewichtung; bei genau <code>,50</code> gibt die Prüfungsnote den Ausschlag).
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">
                Jahresfortgangsnote ({isPoints ? '0–15 Pkt.' : '1–6'})
              </label>
              <input
                type="number"
                className="num"
                min={isPoints ? 0 : 1}
                max={isPoints ? 15 : 6}
                value={fortgang}
                onChange={(e) => setFortgang(Number(e.target.value))}
              />
            </div>

            <div className="form-field">
              <label className="form-label">
                Schriftliche Prüfung ({isPoints ? '0–15 Pkt.' : '1–6'})
              </label>
              <input
                type="number"
                className="num"
                min={isPoints ? 0 : 1}
                max={isPoints ? 15 : 6}
                value={schriftlich}
                onChange={(e) => setSchriftlich(Number(e.target.value))}
              />
            </div>

            <div className="form-field full">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={useOral}
                  onChange={(e) => setUseOral(e.target.checked)}
                />
                <span>Freiwillige / verpflichtende mündliche Prüfung einbeziehen (schriftl. 2 : mündl. 1)</span>
              </label>
            </div>

            {useOral && (
              <div className="form-field">
                <label className="form-label">
                  Mündliche Prüfung ({isPoints ? '0–15 Pkt.' : '1–6'})
                </label>
                <input
                  type="number"
                  className="num"
                  min={isPoints ? 0 : 1}
                  max={isPoints ? 15 : 6}
                  value={muendlich}
                  onChange={(e) => setMuendlich(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          <div
            style={{
              border: '1px solid var(--border-strong)',
              borderLeft: '3px solid var(--primary)',
              borderRadius: 'var(--radius-sm)',
              padding: 14,
              background: 'var(--surface-alt)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Rechnerischer Schnitt: <strong className="num">{combinedRaw.toFixed(2).replace('.', ',')}</strong>
              </div>
              <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>
                Endnote im Abschlusszeugnis:
              </div>
              {isPoints && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Entspricht ca. Abiturnote <strong className="num">{pointsToAbiGrade(finalGrade).toFixed(1).replace('.', ',')}</strong>
                </div>
              )}
            </div>
            <span
              className={`zeugnis-box num ${getScaleColorClass(finalGrade, scale)}`}
              style={{ fontSize: 22, minWidth: 52, height: 44 }}
            >
              {isPoints ? `${finalGrade} P` : finalGrade}
            </span>
          </div>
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
