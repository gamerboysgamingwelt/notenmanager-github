import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, FileText, FlaskConical, Plus, Trash2, Users } from 'lucide-react';
import { api } from '../lib/api';
import { formatAvg, getGradeShortLabel } from '../lib/grades';
import {
  calcWeightedSubjectAverage,
  evaluateRegulationStatus,
  getRoundedDisplay,
  getScaleColorClass,
  isBigGrade,
} from '../lib/schoolSystems';
import { Grade, GradingScale, SchoolTypeId, Subject } from '../types';

interface LinkedChild {
  code: string;
  pin?: string;
  label?: string;
}

interface SharedPayload {
  share_code: string;
  allow_scans: boolean;
  owner: {
    name: string;
    school_class: string;
    school_year: string;
    school_type?: SchoolTypeId;
    grading_scale?: GradingScale;
  };
  subjects: Subject[];
  grades: Grade[];
  upcomingExams: Array<{
    id: number;
    title: string;
    start_date: string;
    subject_hint: string;
  }>;
  scans: Array<{
    id: number;
    grade_id: number;
    mime_type: string;
    page_order: number;
  }>;
}

const STORAGE_KEY = 'notenmanager_parent_children_v1';

interface Props {
  initialCode?: string;
  onSwitchToStudent: () => void;
}

export const ParentView: React.FC<Props> = ({ initialCode, onSwitchToStudent }) => {
  const [children, setChildren] = useState<LinkedChild[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [activeCode, setActiveCode] = useState<string>(initialCode || children[0]?.code || '');
  const [codeInput, setCodeInput] = useState(initialCode || '');
  const [pinInput, setPinInput] = useState('');
  const [data, setData] = useState<SharedPayload | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Local read-only What-if simulation (never modifies student data)
  const [simGrades, setSimGrades] = useState<Grade[]>([]);
  const [simSubjId, setSimSubjId] = useState<number>(0);
  const [simVal, setSimVal] = useState<string>('2');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadChild = useCallback(async (code: string, pin?: string) => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const q = pin ? `?pin=${encodeURIComponent(pin)}` : '';
      const res = await api<SharedPayload>(`/shared/${encodeURIComponent(code)}${q}`);
      setData(res);
      setSimGrades([]);
      if (res.subjects[0]) setSimSubjId(res.subjects[0].id);

      setChildren((prev) => {
        const exists = prev.some((c) => c.code === res.share_code);
        const updated = exists
          ? prev.map((c) => (c.code === res.share_code ? { ...c, label: res.owner.name, pin } : c))
          : [...prev, { code: res.share_code, pin, label: res.owner.name }];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        return updated;
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Code konnte nicht geladen werden');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeCode) {
      const saved = children.find((c) => c.code === activeCode);
      loadChild(activeCode, saved?.pin);
    }
  }, [activeCode]);

  const handleLink = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    setActiveCode(clean);
    loadChild(clean, pinInput.trim() || undefined);
    setCodeInput('');
    setPinInput('');
  };

  const removeChild = (code: string) => {
    const next = children.filter((c) => c.code !== code);
    setChildren(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (activeCode === code) {
      setActiveCode(next[0]?.code || '');
      if (!next[0]) setData(null);
    }
  };

  const scale: GradingScale = data?.owner.grading_scale || '1-6';
  const schoolType: SchoolTypeId = data?.owner.school_type || 'realschule';
  const allGrades = data ? [...data.grades, ...simGrades] : [];
  const regStatus = data
    ? evaluateRegulationStatus(schoolType, scale, data.subjects, allGrades)
    : null;

  return (
    <div className="app-shell">
      <header className="sm-topbar">
        <div className="sm-topbar-left">
          <div className="brand">
            <span className="sm-logo-box">
              <img src="/logo.png" alt="Bayerischer Notenmanager" />
            </span>
            <span>Bayerischer Notenmanager — Eltern-Ansicht</span>
          </div>
          <span className="sm-school-pill" style={{ cursor: 'default' }}>
            <Users size={12} />
            <span>Nur-Lese-Modus</span>
          </span>
        </div>
        <div className="topbar-actions">
          <button type="button" className="topbar-btn" onClick={onSwitchToStudent}>
            <ArrowLeft size={13} /> Zur Schüler-Ansicht
          </button>
        </div>
      </header>

      <main className="container">
        {/* Kinder-Verknüpfung */}
        <section className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-header">
            <span className="panel-title">Verknüpfte Kinder-Profile ({children.length})</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {children.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {children.map((c) => (
                  <div key={c.code} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className={`btn-sm ${activeCode === c.code ? 'btn-primary' : ''}`}
                      onClick={() => setActiveCode(c.code)}
                    >
                      {c.label || c.code} ({c.code})
                    </button>
                    <button
                      type="button"
                      className="btn-sm btn-danger"
                      onClick={() => removeChild(c.code)}
                      title="Verknüpfung entfernen"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleLink} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                required
                className="num"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="6-stelliger Kopplungscode (z. B. A7K9P2)"
                style={{ width: 240 }}
              />
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN (falls gesetzt)"
                style={{ width: 150 }}
              />
              <button type="submit" className="btn-primary">
                <Plus size={13} /> Kind verknüpfen
              </button>
            </form>

            {error && <div className="alert alert-error">{error}</div>}
          </div>
        </section>

        {loading && <div className="panel panel-body">Lade freigegebene Noten...</div>}

        {data && !loading && (
          <>
            <section className="dash-cards">
              <div className={`dash-card accent-${regStatus?.level || 'blue'}`}>
                <div className="dash-card-header">
                  <span>
                    {data.owner.name} {data.owner.school_class && `(${data.owner.school_class})`} · {data.owner.school_year}
                  </span>
                </div>
                <div className="dash-card-body">
                  <div style={{ fontWeight: 600 }}>{regStatus?.headline}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{regStatus?.detail}</div>
                </div>
              </div>

              <div className="dash-card accent-exam">
                <div className="dash-card-header">
                  <span>Anstehende Prüfungen ({data.upcomingExams.length})</span>
                </div>
                <div className="dash-card-body">
                  {data.upcomingExams.length === 0 ? (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Keine anstehenden Prüfungen.</span>
                  ) : (
                    <div className="mini-event-list">
                      {data.upcomingExams.slice(0, 4).map((ev) => (
                        <div key={ev.id} className="mini-event">
                          <span>
                            {ev.subject_hint && <strong>[{ev.subject_hint}] </strong>}
                            {ev.title}
                          </span>
                          <span className="num">
                            {new Date(ev.start_date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="dash-card accent-blue">
                <div className="dash-card-header">
                  <span>
                    <FlaskConical size={13} /> Lokale Was-wäre-wenn Simulation
                  </span>
                  {simGrades.length > 0 && (
                    <button type="button" className="btn-sm" onClick={() => setSimGrades([])}>
                      Zurücksetzen
                    </button>
                  )}
                </div>
                <div className="dash-card-body">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <select
                      value={simSubjId}
                      onChange={(e) => setSimSubjId(Number(e.target.value))}
                      style={{ flex: 1 }}
                    >
                      {data.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.short_name} – {s.full_name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="num"
                      type="number"
                      min={scale === '0-15' ? 0 : 1}
                      max={scale === '0-15' ? 15 : 6}
                      value={simVal}
                      onChange={(e) => setSimVal(e.target.value)}
                      style={{ width: 62 }}
                    />
                    <button
                      type="button"
                      className="btn-sm btn-primary"
                      onClick={() => {
                        const v = Number(simVal);
                        if (Number.isNaN(v) || !simSubjId) return;
                        setSimGrades((prev) => [
                          ...prev,
                          {
                            id: -Date.now(),
                            subject_id: simSubjId,
                            value: v,
                            weight: 2,
                            type: 'Schulaufgabe',
                            date: new Date().toISOString().slice(0, 10),
                            note: 'Eltern-Simulation',
                            isSim: true,
                          },
                        ]);
                      }}
                    >
                      Testen
                    </button>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Verändert keine Originalnoten des Kindes.
                  </span>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <span className="panel-title">Freigegebene Fächerübersicht</span>
              </div>
              <div className="table-wrap">
                <table className="subject-table">
                  <thead>
                    <tr>
                      <th>Fach</th>
                      <th>Große LN</th>
                      <th>Kleine LN</th>
                      <th style={{ textAlign: 'right' }}>Ø Schnitt</th>
                      <th style={{ textAlign: 'center' }}>Zgn.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.subjects.map((s) => {
                      const sg = allGrades.filter((g) => g.subject_id === s.id);
                      const big = sg.filter(isBigGrade);
                      const small = sg.filter((g) => !isBigGrade(g));
                      const avg = calcWeightedSubjectAverage(sg, s.weighting_mode || '2:1');
                      const cls = avg !== null ? getScaleColorClass(avg, scale) : '';

                      const renderChip = (g: Grade) => {
                        const scan = data.allow_scans
                          ? data.scans.find((sc) => sc.grade_id === g.id)
                          : undefined;
                        return (
                          <span
                            key={g.id}
                            className={`grade-chip num ${getScaleColorClass(g.value, scale)} ${
                              g.isSim ? 'grade-sim' : ''
                            }`}
                            onClick={() => {
                              if (scan) {
                                setLightboxUrl(
                                  `/api/scans/${scan.id}?shareCode=${encodeURIComponent(data.share_code)}`
                                );
                              }
                            }}
                            title={`${g.type} (${g.weight}×) am ${g.date}${g.note ? ` — ${g.note}` : ''}`}
                          >
                            {g.value}
                            <span className="grade-meta">{getGradeShortLabel(g.type)}</span>
                            {scan && <FileText size={11} />}
                          </span>
                        );
                      };

                      return (
                        <tr key={s.id}>
                          <td>
                            <strong>{s.short_name}</strong> {s.full_name}
                          </td>
                          <td>
                            <div className="grade-list">{big.length ? big.map(renderChip) : '–'}</div>
                          </td>
                          <td>
                            <div className="grade-list">{small.length ? small.map(renderChip) : '–'}</div>
                          </td>
                          <td className={`num ${cls}`} style={{ textAlign: 'right', fontWeight: 700 }}>
                            {formatAvg(avg)}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={`zeugnis-box num ${cls}`}>
                              {getRoundedDisplay(avg, scale)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {lightboxUrl && (
        <div className="modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="panel-title">Freigegebener Leistungsnachweis</span>
              <button className="btn-sm" onClick={() => setLightboxUrl(null)}>
                Schließen
              </button>
            </div>
            <div className="modal-body" style={{ alignItems: 'center' }}>
              <img src={lightboxUrl} alt="Scan" style={{ maxWidth: '100%', maxHeight: '72vh' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
