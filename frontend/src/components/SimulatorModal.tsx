import React, { useState } from 'react';
import { Award, Calculator, X } from 'lucide-react';
import { formatAvg } from '../lib/grades';
import {
  calcWeightedSubjectAverage,
  getRoundedDisplay,
  getScaleColorClass,
} from '../lib/schoolSystems';
import { Grade, GradingScale, Subject } from '../types';

interface Props {
  subjects: Subject[];
  grades: Grade[];
  scale?: GradingScale;
  initialSubjectId?: number;
  onOpenExamCalc?: () => void;
  onClose: () => void;
}

export const SimulatorModal: React.FC<Props> = ({
  subjects,
  grades,
  scale = '1-6',
  initialSubjectId,
  onOpenExamCalc,
  onClose,
}) => {
  const isPoints = scale === '0-15';
  const [subjectId, setSubjectId] = useState<number>(initialSubjectId || subjects[0]?.id || 0);
  const [nextKind, setNextKind] = useState<'big' | 'small'>('big');
  const [nextWeight, setNextWeight] = useState<number>(2);
  const [targetGrade, setTargetGrade] = useState<number>(isPoints ? 10 : 2);

  const selectedSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const mode = selectedSubject?.weighting_mode || '2:1';
  const subGrades = grades.filter((g) => g.subject_id === subjectId);
  const currentAvg = calcWeightedSubjectAverage(subGrades, mode);

  const simulateWith = (val: number): { newAvg: number | null; newRounded: string } => {
    const simGrade: Grade = {
      id: -999999,
      subject_id: subjectId,
      value: val,
      weight: nextWeight,
      type: nextKind === 'big' ? 'Schulaufgabe' : 'Stegreifaufgabe (Ex)',
      date: '',
      note: 'Simulation',
      isSim: true,
    };
    const nextAvg = calcWeightedSubjectAverage([...subGrades, simGrade], mode);
    return {
      newAvg: nextAvg,
      newRounded: getRoundedDisplay(nextAvg, scale),
    };
  };

  // Prüfe alle möglichen Werte (1..6 bzw. 15..0) exakt über die echte bayerische Formel
  const candidates = isPoints
    ? Array.from({ length: 16 }, (_, i) => 15 - i)
    : [1, 2, 3, 4, 5, 6];

  const passingCandidates = candidates.filter((val) => {
    const { newAvg } = simulateWith(val);
    if (newAvg === null) return false;
    return isPoints ? newAvg >= targetGrade - 0.49 : newAvg <= targetGrade + 0.49;
  });

  // Schlechteste (1-6: größte, 0-15: kleinste) Note, die noch zum Ziel reicht
  const thresholdGrade =
    passingCandidates.length > 0
      ? isPoints
        ? Math.min(...passingCandidates)
        : Math.max(...passingCandidates)
      : null;

  const previewValues = isPoints ? [15, 13, 10, 8, 5, 3, 0] : [1, 2, 3, 4, 5, 6];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <Calculator size={15} /> Wunschnoten-Rechner (&bdquo;Was brauche ich?&ldquo;)
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Rechnet automatisch mit der echten Gewichtung dieses Fachs (
            <strong>{mode === '2:1' ? '2:1 Groß zu Klein' : 'alle kleinen LN 1-fach'}</strong>).
          </div>

          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label">Fach auswählen</label>
              <select value={subjectId} onChange={(e) => setSubjectId(Number(e.target.value))}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.short_name}] {s.full_name} ({s.weighting_mode === '1:1' ? '1-fach' : '2:1'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Art der nächsten Note</label>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`btn-sm ${nextKind === 'small' ? 'btn-primary' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setNextKind('small');
                    setNextWeight(1);
                  }}
                >
                  Kleine LN (1×)
                </button>
                <button
                  type="button"
                  className={`btn-sm ${nextKind === 'big' ? 'btn-primary' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setNextKind('big');
                    setNextWeight(2);
                  }}
                >
                  Schulaufgabe (2×)
                </button>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">
                {isPoints ? 'Ziel-Zeugnispunkte' : 'Ziel-Zeugnisnote'}
              </label>
              <div style={{ display: 'flex', gap: 4 }}>
                {(isPoints ? [13, 10, 7, 5] : [1, 2, 3, 4]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`btn-sm num ${targetGrade === t ? 'btn-primary' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setTargetGrade(t)}
                  >
                    {isPoints ? `${t} P.` : t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              border: '1px solid var(--border-strong)',
              borderLeft: '3px solid var(--primary)',
              borderRadius: 'var(--radius-sm)',
              padding: 12,
              background: 'var(--surface-alt)',
            }}
          >
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Aktueller Schnitt:{' '}
              <strong className="num">
                {currentAvg !== null
                  ? isPoints
                    ? `${formatAvg(currentAvg)} Pkt.`
                    : `Ø ${formatAvg(currentAvg)}`
                  : 'noch keine Noten'}
              </strong>{' '}
              ({subGrades.length} {subGrades.length === 1 ? 'Note' : 'Noten'})
            </div>
            <div style={{ marginTop: 6, fontSize: 14 }}>
              Für{' '}
              <strong className="num">
                {isPoints ? `mindestens ${targetGrade} Punkte` : `eine sichere ${targetGrade}`}
              </strong>{' '}
              brauchst du in der nächsten{' '}
              <strong>{nextKind === 'big' ? 'Schulaufgabe' : 'kleinen Note'}</strong>:
              <div style={{ marginTop: 4 }}>
                {thresholdGrade === null ? (
                  <strong className="num grade-5">
                    Mit einer einzelnen Note leider noch nicht erreichbar
                  </strong>
                ) : (!isPoints && thresholdGrade === 6) || (isPoints && thresholdGrade === 0) ? (
                  <strong className="num grade-1">
                    Ziel schon sicher — jede {isPoints ? 'Punktzahl' : 'Note'} reicht!
                  </strong>
                ) : (
                  <strong className={`num ${getScaleColorClass(thresholdGrade, scale)}`}>
                    {isPoints
                      ? `Mindestens ${thresholdGrade} Punkte`
                      : `Mindestens Note ${thresholdGrade} (oder besser)`}
                  </strong>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Was-wäre-wenn Vorschau ({nextKind === 'big' ? 'Schulaufgabe' : 'kleine Note'})
            </div>
            <div className="table-wrap" style={{ border: '1px solid var(--border)' }}>
              <table className="subject-table">
                <thead>
                  <tr>
                    <th>Wenn nächste Note</th>
                    <th style={{ textAlign: 'right' }}>Neuer Schnitt</th>
                    <th style={{ textAlign: 'center' }}>Neue Zgn.</th>
                  </tr>
                </thead>
                <tbody>
                  {previewValues.map((val) => {
                    const { newAvg, newRounded } = simulateWith(val);
                    return (
                      <tr key={val}>
                        <td className={`num ${getScaleColorClass(val, scale)}`} style={{ fontWeight: 700 }}>
                          {isPoints ? `${val} Punkte` : `Note ${val}`}
                        </td>
                        <td
                          className={`num ${newAvg !== null ? getScaleColorClass(newAvg, scale) : ''}`}
                          style={{ textAlign: 'right', fontWeight: 700 }}
                        >
                          {formatAvg(newAvg)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`zeugnis-box num ${
                              newAvg !== null ? getScaleColorClass(newAvg, scale) : ''
                            }`}
                          >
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
        </div>

        <div className="modal-footer" style={{ justifyContent: onOpenExamCalc ? 'space-between' : 'flex-end' }}>
          {onOpenExamCalc && (
            <button
              type="button"
              className="btn-sm"
              onClick={() => {
                onClose();
                onOpenExamCalc();
              }}
            >
              <Award size={13} /> Zum Abschlussprüfungs-Rechner
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
