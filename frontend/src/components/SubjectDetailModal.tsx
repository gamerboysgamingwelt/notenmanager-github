import React from 'react';
import {
  Calculator,
  CalendarCheck,
  FileText,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { formatAvg, getGradeShortLabel } from '../lib/grades';
import {
  calcWeightedSubjectAverage,
  getKippeInfo,
  getRoundedDisplay,
  getScaleColorClass,
  isBigGrade,
  SchoolTypeConfig,
} from '../lib/schoolSystems';
import { CalendarEvent, Grade, GradingScale, Subject } from '../types';

interface Props {
  subject: Subject;
  grades: Grade[];
  exams: CalendarEvent[];
  scanGradeIds: Set<number>;
  scale: GradingScale;
  schoolCfg: SchoolTypeConfig;
  onAddGrade: () => void;
  onEditGrade: (g: Grade) => void;
  onRemoveSimGrade: (id: number) => void;
  onOpenScans: (gradeId?: number) => void;
  onEditSubject: () => void;
  onOpenSimulator: () => void;
  onClose: () => void;
}

function weightedPartAvg(list: Grade[]): number | null {
  if (list.length === 0) return null;
  let sum = 0;
  let wSum = 0;
  for (const g of list) {
    const w = g.weight > 0 ? g.weight : 1;
    sum += g.value * w;
    wSum += w;
  }
  return wSum > 0 ? sum / wSum : null;
}

export const SubjectDetailModal: React.FC<Props> = ({
  subject,
  grades,
  exams,
  scanGradeIds,
  scale,
  schoolCfg,
  onAddGrade,
  onEditGrade,
  onRemoveSimGrade,
  onOpenScans,
  onEditSubject,
  onOpenSimulator,
  onClose,
}) => {
  const mode = subject.weighting_mode || '2:1';
  const bigGrades = grades.filter(isBigGrade);
  const smallGrades = grades.filter((g) => !isBigGrade(g));
  const bigAvg = weightedPartAvg(bigGrades);
  const smallAvg = weightedPartAvg(smallGrades);
  const totalAvg = calcWeightedSubjectAverage(grades, mode);
  const rounded = getRoundedDisplay(totalAvg, scale);
  const kippe = getKippeInfo(totalAvg, scale);
  const colorClass = totalAvg !== null ? getScaleColorClass(totalAvg, scale) : '';

  let formulaText = 'Noch keine Noten eingetragen.';
  if (totalAvg !== null) {
    if (mode === '1:1' || (bigAvg === null && smallAvg !== null)) {
      formulaText = `Alle ${grades.length} Noten werden nach ihren Einzelgewichten gemittelt → Ø ${formatAvg(totalAvg)}.`;
    } else if (bigAvg !== null && smallAvg === null) {
      formulaText = `Bisher nur ${schoolCfg.bigLabel} vorhanden → Schnitt direkt Ø ${formatAvg(bigAvg)}.`;
    } else if (bigAvg !== null && smallAvg !== null) {
      formulaText = `(${formatAvg(bigAvg)} [Groß] × 2 + ${formatAvg(smallAvg)} [Klein] × 1) ÷ 3 = ${formatAvg(totalAvg)}`;
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label={`Fachdetails ${subject.full_name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="panel-title">
            <span className="sm-subject-code" style={{ width: 24, height: 24, fontSize: 11 }}>
              {subject.short_name}
            </span>
            <span>{subject.full_name}</span>
            {Boolean(subject.is_promotion_subject) && (
              <span className="badge badge-primary" title="Vorrückungsfach">
                Vorrückungsfach (X)
              </span>
            )}
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Kopf-Zusammenfassung */}
          <div className="sm-subj-detail-head">
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {subject.teacher ? `Lehrkraft: ${subject.teacher} · ` : ''}
                Gewichtung:{' '}
                <strong>
                  {mode === '2:1' ? '2:1 (Groß doppelt : Klein einfach)' : 'Alle kleinen LN 1-fach'}
                </strong>
              </div>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <span className={`num ${colorClass}`} style={{ fontSize: 28, fontWeight: 700, lineHeight: 1 }}>
                  {totalAvg !== null
                    ? scale === '0-15'
                      ? `${formatAvg(totalAvg)} Pkt.`
                      : `Ø ${formatAvg(totalAvg)}`
                    : '–'}
                </span>
                {totalAvg !== null && (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Zeugnis-Einschätzung:{' '}
                    <span className={`zeugnis-box num ${colorClass}`} style={{ marginLeft: 4 }}>
                      {rounded}
                    </span>
                  </span>
                )}
                {kippe.isKippe && (
                  <span className="kippe-tag" style={{ marginLeft: 0 }}>
                    KIPPT: {kippe.hint}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-sm btn-primary"
                onClick={() => {
                  onClose();
                  onAddGrade();
                }}
              >
                <Plus size={12} /> Note eintragen
              </button>
              <button
                type="button"
                className="btn-sm"
                onClick={() => {
                  onClose();
                  onOpenSimulator();
                }}
              >
                <Calculator size={12} /> Wunschnote berechnen
              </button>
              <button
                type="button"
                className="btn-sm"
                onClick={() => {
                  onClose();
                  onEditSubject();
                }}
              >
                <Pencil size={12} /> Fach bearbeiten
              </button>
            </div>
          </div>

          {/* Transparente Rechenerklärung */}
          <div className="sm-formula-box">
            <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary)', marginBottom: 4 }}>
              So berechnet sich dein Schnitt ({schoolCfg.regulation}):
            </div>
            <div className="num" style={{ fontSize: 12.5 }}>{formulaText}</div>
            {bigAvg !== null && smallAvg !== null && mode === '2:1' && (
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                <span>Ø {schoolCfg.bigLabel}: <strong className="num">{formatAvg(bigAvg)}</strong></span>
                <span>Ø {schoolCfg.smallLabel}: <strong className="num">{formatAvg(smallAvg)}</strong></span>
              </div>
            )}
          </div>

          {/* Notenliste */}
          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Eingetragene Leistungsnachweise ({grades.length})
            </div>
            {grades.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Noch keine Noten in {subject.full_name} vorhanden.
              </div>
            ) : (
              <div className="table-wrap" style={{ border: '1px solid var(--border)' }}>
                <table className="subject-table">
                  <thead>
                    <tr>
                      <th>Datum</th>
                      <th>Art</th>
                      <th>Gewicht</th>
                      <th>Note</th>
                      <th>Notiz / Thema</th>
                      <th style={{ textAlign: 'right' }}>Aktion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((g) => (
                      <tr key={g.id}>
                        <td className="num" style={{ color: 'var(--text-muted)' }}>
                          {g.date
                            ? new Date(g.date + 'T00:00:00').toLocaleDateString('de-DE')
                            : '–'}
                        </td>
                        <td>
                          <span className="badge">{getGradeShortLabel(g.type)}</span>{' '}
                          <span style={{ fontSize: 12 }}>{g.type}</span>
                          {g.isSim && (
                            <span className="badge badge-warn" style={{ marginLeft: 5 }}>
                              Simulation
                            </span>
                          )}
                        </td>
                        <td className="num">{g.weight}×</td>
                        <td>
                          <span
                            className={`grade-chip num ${getScaleColorClass(g.value, scale)} ${
                              g.isSim ? 'grade-sim' : ''
                            }`}
                          >
                            {g.value}
                            {g.tendency || ''}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                          {g.note || '–'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            {!g.isSim && (
                              <button
                                type="button"
                                className="btn-sm"
                                title={scanGradeIds.has(g.id) ? 'Scan ansehen' : 'Scan anhängen'}
                                onClick={() => {
                                  onClose();
                                  onOpenScans(g.id);
                                }}
                              >
                                <FileText size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-sm"
                              onClick={() => {
                                if (g.isSim) {
                                  onRemoveSimGrade(g.id);
                                } else {
                                  onClose();
                                  onEditGrade(g);
                                }
                              }}
                            >
                              {g.isSim ? 'Entfernen' : 'Bearbeiten'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Verknüpfte anstehende Prüfungen */}
          {exams.length > 0 && (
            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>
                <CalendarCheck size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Anstehende Prüfungen in {subject.short_name} ({exams.length})
              </div>
              <div className="mini-event-list">
                {exams.map((ev) => (
                  <div key={ev.id} className="mini-event">
                    <span>{ev.title}</span>
                    <span className="sm-date-badge exam">
                      {new Date(ev.start_date).toLocaleDateString('de-DE', {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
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
