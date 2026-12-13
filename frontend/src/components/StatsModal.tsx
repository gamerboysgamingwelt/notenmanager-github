import React from 'react';
import { BarChart3, X } from 'lucide-react';
import { formatAvg } from '../lib/grades';
import {
  calcWeightedSubjectAverage,
  getScaleColorClass,
  isBigGrade,
} from '../lib/schoolSystems';
import { Grade, GradingScale, Subject } from '../types';

interface Props {
  subjects: Subject[];
  grades: Grade[];
  scale?: GradingScale;
  onClose: () => void;
}

export const StatsModal: React.FC<Props> = ({
  subjects,
  grades,
  scale = '1-6',
  onClose,
}) => {
  const isPoints = scale === '0-15';

  const counts = isPoints
    ? [
        { label: '13–15 Pkt.', min: 13, max: 15, color: 'var(--grade-1)' },
        { label: '10–12 Pkt.', min: 10, max: 12, color: 'var(--grade-2)' },
        { label: '7–9 Pkt.', min: 7, max: 9, color: 'var(--grade-3)' },
        { label: '5–6 Pkt.', min: 5, max: 6, color: 'var(--grade-4)' },
        { label: '1–4 Pkt.', min: 1, max: 4, color: 'var(--grade-5)' },
        { label: '0 Pkt.', min: 0, max: 0, color: 'var(--grade-6)' },
      ].map((b) => ({
        ...b,
        count: grades.filter((g) => g.value >= b.min && g.value <= b.max).length,
      }))
    : [1, 2, 3, 4, 5, 6].map((n) => ({
        label: `Note ${n}`,
        count: grades.filter((g) => Math.round(g.value) === n).length,
        color: `var(--grade-${n})`,
      }));

  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  const subjectAvgs = subjects
    .map((s) => ({
      subject: s,
      avg: calcWeightedSubjectAverage(
        grades.filter((g) => g.subject_id === s.id),
        s.weighting_mode || '2:1'
      ),
    }))
    .filter((x): x is { subject: Subject; avg: number } => x.avg !== null)
    .sort((a, b) => (isPoints ? b.avg - a.avg : a.avg - b.avg));

  const best = subjectAvgs[0] || null;
  const worst = subjectAvgs.length > 1 ? subjectAvgs[subjectAvgs.length - 1] : null;

  const bigGrades = grades.filter(isBigGrade);
  const smallGrades = grades.filter((g) => !isBigGrade(g));
  const bigAvg = calcWeightedSubjectAverage(bigGrades, '1:1');
  const smallAvg = calcWeightedSubjectAverage(smallGrades, '1:1');

  const chrono = [...grades].sort((a, b) => a.date.localeCompare(b.date));
  const trendPoints: Array<{ date: string; avg: number }> = [];
  let runSum = 0;
  let runW = 0;
  for (const g of chrono) {
    const w = g.weight > 0 ? g.weight : 1;
    runSum += g.value * w;
    runW += w;
    trendPoints.push({ date: g.date, avg: runSum / runW });
  }

  const maxY = isPoints ? 15 : 6;
  const minY = isPoints ? 0 : 1;
  const svgW = 540;
  const svgH = 120;
  const polyPoints =
    trendPoints.length >= 2
      ? trendPoints
          .map((p, i) => {
            const x = 16 + (i / (trendPoints.length - 1)) * (svgW - 32);
            const norm = (p.avg - minY) / Math.max(0.5, maxY - minY);
            const y = isPoints ? svgH - 16 - norm * (svgH - 32) : 16 + norm * (svgH - 32);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <BarChart3 size={14} /> Noten-Statistik &amp; Auswertung
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 0 }}>
            <div className="kpi-cell">
              <div className="kpi-label">Bestes Fach</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 700 }}>
                {best ? (
                  <>
                    {best.subject.short_name} ·{' '}
                    <span className={getScaleColorClass(best.avg, scale)}>
                      {isPoints ? `${formatAvg(best.avg)} Pkt.` : `Ø ${formatAvg(best.avg)}`}
                    </span>
                  </>
                ) : (
                  '–'
                )}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Aufhol-Fokus</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 700 }}>
                {worst ? (
                  <>
                    {worst.subject.short_name} ·{' '}
                    <span className={getScaleColorClass(worst.avg, scale)}>
                      {isPoints ? `${formatAvg(worst.avg)} Pkt.` : `Ø ${formatAvg(worst.avg)}`}
                    </span>
                  </>
                ) : (
                  '–'
                )}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Ø Große LN ({bigGrades.length})</div>
              <div
                className={`num ${bigAvg !== null ? getScaleColorClass(bigAvg, scale) : ''}`}
                style={{ fontSize: 18, fontWeight: 700 }}
              >
                {formatAvg(bigAvg)}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Ø Kleine LN ({smallGrades.length})</div>
              <div
                className={`num ${smallAvg !== null ? getScaleColorClass(smallAvg, scale) : ''}`}
                style={{ fontSize: 18, fontWeight: 700 }}
              >
                {formatAvg(smallAvg)}
              </div>
            </div>
          </div>

          {trendPoints.length >= 2 && (
            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: 12,
                background: 'var(--surface-alt)',
              }}
            >
              <div className="form-label" style={{ marginBottom: 6 }}>
                Schnitt-Verlauf über das Schuljahr ({trendPoints[0].date || 'Start'} →{' '}
                {trendPoints[trendPoints.length - 1].date || 'Aktuell'})
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 110, display: 'block' }}>
                <line
                  x1="16"
                  y1={svgH / 2}
                  x2={svgW - 16}
                  y2={svgH / 2}
                  stroke="var(--border-strong)"
                  strokeDasharray="3 3"
                />
                <polyline fill="none" stroke="var(--primary)" strokeWidth="2.5" points={polyPoints} />
              </svg>
            </div>
          )}

          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 12, background: 'var(--bg)' }}>
            <div className="form-label" style={{ marginBottom: 10 }}>
              Notenverteilung ({grades.length} Noten gesamt)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {counts.map((c) => {
                const pct = grades.length > 0 ? Math.round((c.count / grades.length) * 100) : 0;
                const barW = (c.count / maxCount) * 100;
                return (
                  <div
                    key={c.label}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '76px 1fr 72px',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span className="num" style={{ fontWeight: 700, fontSize: 12 }}>
                      {c.label}
                    </span>
                    <div
                      style={{
                        height: 14,
                        background: 'var(--surface-alt)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ height: '100%', width: `${barW}%`, background: c.color }} />
                    </div>
                    <span className="num" style={{ textAlign: 'right', fontSize: 12 }}>
                      {c.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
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
