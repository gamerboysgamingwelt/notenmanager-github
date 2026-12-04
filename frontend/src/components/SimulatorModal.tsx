import React, { useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { calcSubjectAverage, formatAvg, getGradeColorClass } from '../lib/grades';
import { Grade, Subject } from '../types';

interface Props {
  subjects: Subject[];
  grades: Grade[];
  initialSubjectId?: number;
  onClose: () => void;
}

export const SimulatorModal: React.FC<Props> = ({
  subjects,
  grades,
  initialSubjectId,
  onClose,
}) => {
  const [subjectId, setSubjectId] = useState<number>(initialSubjectId || subjects[0]?.id || 0);
  const [nextWeight, setNextWeight] = useState<number>(2);
  const [targetGrade, setTargetGrade] = useState<number>(2);

  const subGrades = grades.filter((g) => g.subject_id === subjectId);
  const currentAvg = calcSubjectAverage(subGrades);
  const currentWeightedSum = subGrades.reduce((acc, g) => acc + g.value * g.weight, 0);
  const currentTotalWeight = subGrades.reduce((acc, g) => acc + g.weight, 0);

  // Target threshold: to get Zeugnisnote N, average must be <= N + 0.50 (strictly < N + 0.50 in Bavaria, safe <= N + 0.49)
  const targetThreshold = targetGrade + 0.49;
  const neededRaw =
    (targetThreshold * (currentTotalWeight + nextWeight) - currentWeightedSum) / nextWeight;

  const simulateWith = (val: number) => {
    const newAvg = (currentWeightedSum + val * nextWeight) / (currentTotalWeight + nextWeight);
    const newRounded = Math.min(6, Math.max(1, Math.round(newAvg)));
    return { newAvg, newRounded };
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <Calculator size={14} /> Was-brauche-ich? Notenrechner
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label">Fach auswählen</label>
              <select value={subjectId} onChange={(e) => setSubjectId(Number(e.target.value))}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.short_name}] {s.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Gewichtung der nächsten Note</label>
              <div style={{ display: 'flex', gap: 4 }}>
                {[
                  { w: 1, label: '1× (Ex / Mündl.)' },
                  { w: 2, label: '2× (Schulaufg.)' },
                ].map((opt) => (
                  <button
                    key={opt.w}
                    type="button"
                    className={`btn-sm mono ${nextWeight === opt.w ? 'btn-primary' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setNextWeight(opt.w)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Ziel-Zeugnisnote</label>
              <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2, 3, 4].map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`btn-sm mono ${targetGrade === t ? 'btn-primary' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setTargetGrade(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              border: '1px solid var(--border-strong)',
              padding: 12,
              background: 'var(--bg)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Aktueller Schnitt: <strong className="mono">{formatAvg(currentAvg)}</strong> ({subGrades.length} Noten)
            </div>
            <div style={{ marginTop: 6, fontSize: 14 }}>
              Für eine sichere <strong className="mono">{targetGrade}</strong> (≤ {targetThreshold.toFixed(2).replace('.', ',')}) brauchst du mindestens:{' '}
              {neededRaw > 6 ? (
                <strong className="mono grade-1">Jede Note reicht (sogar 6)</strong>
              ) : neededRaw < 1 ? (
                <strong className="mono grade-5">Mit einer einzelnen Note nicht erreichbar</strong>
              ) : (
                <strong className={`mono ${getGradeColorClass(Math.floor(neededRaw))}`}>
                  Note {Math.floor(neededRaw)} (rechnerisch ≤ {neededRaw.toFixed(2).replace('.', ',')})
                </strong>
              )}
            </div>
          </div>

          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Was-wäre-wenn Vorschau (bei Gewichtung {nextWeight}×)
            </div>
            <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th>Wenn nächste Note</th>
                  <th style={{ textAlign: 'right' }}>Neuer Schnitt</th>
                  <th style={{ textAlign: 'center' }}>Neue Zgn.</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5, 6].map((val) => {
                  const { newAvg, newRounded } = simulateWith(val);
                  return (
                    <tr key={val}>
                      <td className={`mono ${getGradeColorClass(val)}`} style={{ fontWeight: 700 }}>
                        Note {val}
                      </td>
                      <td className={`mono ${getGradeColorClass(newAvg)}`} style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatAvg(newAvg)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`zeugnis-box mono ${getGradeColorClass(newRounded)}`}>
                          {newRounded}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
