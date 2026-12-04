import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import {
  calcOverallAverage,
  calcSubjectAverage,
  formatAvg,
  getGradeColorClass,
  getGradeShortLabel,
} from '../lib/grades';
import { Grade, Subject } from '../types';

interface ShareData {
  owner: { name: string; school_class: string; school_year: string };
  subjects: Subject[];
  grades: Grade[];
}

export const SharePage: React.FC<{ token: string }> = ({ token }) => {
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<ShareData>(`/share/${token}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Link ungültig'));
  }, [token]);

  if (error) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card panel-body">
          <div className="alert alert-error">{error}</div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="auth-wrapper">
        <div className="mono">Lade Notenübersicht...</div>
      </div>
    );
  }

  const promoAvg = calcOverallAverage(data.subjects, data.grades, true);
  const allAvg = calcOverallAverage(data.subjects, data.grades, false);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span>REALSCHUL-NOTENMANAGER</span>
          <span className="brand-tag mono">FREIGABE (NUR LESEN)</span>
        </div>
        <div className="mono" style={{ fontSize: 12 }}>
          {data.owner.name} {data.owner.school_class && `· ${data.owner.school_class}`} · {data.owner.school_year}
        </div>
      </header>

      <main className="container">
        <div className="kpi-grid">
          <div className="kpi-cell">
            <div className="kpi-label">Schnitt (Vorrückung)</div>
            <div className="kpi-value mono">{formatAvg(promoAvg)}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Schnitt (Alle Fächer)</div>
            <div className="kpi-value mono">{formatAvg(allAvg)}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Fächer</div>
            <div className="kpi-value mono">{data.subjects.length}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Noten gesamt</div>
            <div className="kpi-value mono">{data.grades.length}</div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Notenübersicht</span>
          </div>
          <table className="subject-table">
            <thead>
              <tr>
                <th>Fach</th>
                <th>Vorr.</th>
                <th>Noten</th>
                <th style={{ textAlign: 'right' }}>Ø Schnitt</th>
              </tr>
            </thead>
            <tbody>
              {data.subjects.map((s) => {
                const subGrades = data.grades.filter((g) => g.subject_id === s.id);
                const avg = calcSubjectAverage(subGrades);
                return (
                  <tr key={s.id}>
                    <td>
                      <strong className="mono">{s.short_name}</strong> {s.full_name}
                    </td>
                    <td className="mono">{s.is_promotion_subject ? 'X' : '–'}</td>
                    <td>
                      <div className="grade-list">
                        {subGrades.map((g) => (
                          <span key={g.id} className="grade-chip mono">
                            <span className={`grade-val ${getGradeColorClass(g.value)}`}>{g.value}</span>
                            <span className="grade-meta">
                              {getGradeShortLabel(g.type)}×{g.weight}
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className={`mono ${avg !== null ? getGradeColorClass(avg) : ''}`} style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatAvg(avg)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};
