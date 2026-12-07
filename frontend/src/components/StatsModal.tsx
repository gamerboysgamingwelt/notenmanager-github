import React from 'react';
import { BarChart3, X } from 'lucide-react';
import { calcSubjectAverage, formatAvg, getGradeColorClass } from '../lib/grades';
import { Grade, Subject } from '../types';

interface Props {
  subjects: Subject[];
  grades: Grade[];
  onClose: () => void;
}

export const StatsModal: React.FC<Props> = ({ subjects, grades, onClose }) => {
  const counts = [1, 2, 3, 4, 5, 6].map((n) => ({
    grade: n,
    count: grades.filter((g) => Math.round(g.value) === n).length,
  }));
  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  const subjectAvgs = subjects
    .map((s) => ({
      subject: s,
      avg: calcSubjectAverage(grades.filter((g) => g.subject_id === s.id)),
    }))
    .filter((x): x is { subject: Subject; avg: number } => x.avg !== null)
    .sort((a, b) => a.avg - b.avg);

  const best = subjectAvgs[0] || null;
  const worst = subjectAvgs[subjectAvgs.length - 1] || null;

  const saGrades = grades.filter((g) => g.type === 'Schulaufgabe');
  const otherGrades = grades.filter((g) => g.type !== 'Schulaufgabe');
  const saAvg = calcSubjectAverage(saGrades);
  const otherAvg = calcSubjectAverage(otherGrades);

  // Build cumulative average trend over time (sorted by date)
  const chrono = [...grades].sort((a, b) => a.date.localeCompare(b.date));
  const trendPoints: Array<{ date: string; avg: number }> = [];
  let runSum = 0;
  let runW = 0;
  for (const g of chrono) {
    runSum += g.value * g.weight;
    runW += g.weight;
    trendPoints.push({ date: g.date, avg: runSum / runW });
  }
  const maxY = Math.max(6, ...trendPoints.map((p) => p.avg));
  const minY = Math.min(1, ...trendPoints.map((p) => p.avg));
  const svgW = 540;
  const svgH = 120;
  const polyPoints =
    trendPoints.length >= 2
      ? trendPoints
          .map((p, i) => {
            const x = 16 + (i / (trendPoints.length - 1)) * (svgW - 32);
            const norm = (p.avg - minY) / Math.max(0.5, maxY - minY);
            const y = maxY > 6 ? svgH - 16 - norm * (svgH - 32) : 16 + norm * (svgH - 32);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <BarChart3 size={14} /> Noten-Statistik & Auswertung
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 0 }}>
            <div className="kpi-cell">
              <div className="kpi-label">Bestes Fach</div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>
                {best ? (
                  <>
                    {best.subject.short_name} · <span className={getGradeColorClass(best.avg)}>Ø {formatAvg(best.avg)}</span>
                  </>
                ) : (
                  '–'
                )}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Schlechtestes Fach</div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>
                {worst ? (
                  <>
                    {worst.subject.short_name} · <span className={getGradeColorClass(worst.avg)}>Ø {formatAvg(worst.avg)}</span>
                  </>
                ) : (
                  '–'
                )}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Ø Schulaufgaben ({saGrades.length})</div>
              <div className={`mono ${saAvg !== null ? getGradeColorClass(saAvg) : ''}`} style={{ fontSize: 18, fontWeight: 700 }}>
                {formatAvg(saAvg)}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Ø Kleine Leistungsn. ({otherGrades.length})</div>
              <div className={`mono ${otherAvg !== null ? getGradeColorClass(otherAvg) : ''}`} style={{ fontSize: 18, fontWeight: 700 }}>
                {formatAvg(otherAvg)}
              </div>
            </div>
          </div>

          {trendPoints.length >= 2 && (
            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 12, background: 'var(--surface-alt)' }}>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Schnitt-Verlauf über das Schuljahr ({trendPoints[0].date} → {trendPoints[trendPoints.length - 1].date})
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 110, display: 'block' }}>
                <line x1="16" y1={svgH / 2} x2={svgW - 16} y2={svgH / 2} stroke="var(--border-strong)" strokeDasharray="3 3" />
                <polyline
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="2.5"
                  points={polyPoints}
                />
              </svg>
            </div>
          )}

          <div style={{ border: '1px solid var(--border)', padding: 12, background: 'var(--bg)' }}>
            <div className="form-label" style={{ marginBottom: 10 }}>
              Notenverteilung ({grades.length} Noten gesamt)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {counts.map((c) => {
                const pct = grades.length > 0 ? Math.round((c.count / grades.length) * 100) : 0;
                const barW = (c.count / maxCount) * 100;
                return (
                  <div key={c.grade} style={{ display: 'grid', gridTemplateColumns: '56px 1fr 72px', alignItems: 'center', gap: 10 }}>
                    <span className={`mono ${getGradeColorClass(c.grade)}`} style={{ fontWeight: 700 }}>
                      Note {c.grade}
                    </span>
                    <div style={{ height: 14, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${barW}%`,
                          background: `var(--grade-${c.grade})`,
                        }}
                      />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: 12 }}>
                      {c.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
