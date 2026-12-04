import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calculator,
  Calendar,
  FileScan,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Settings,
  Share2,
  Sun,
} from 'lucide-react';
import { api } from './lib/api';
import {
  calcOverallAverage,
  calcSubjectAverage,
  formatAvg,
  getGradeColorClass,
  getGradeShortLabel,
} from './lib/grades';
import { CalendarEvent, Grade, GradeType, Subject, User } from './types';
import { AuthView } from './components/AuthView';
import { SubjectModal } from './components/SubjectModal';
import { GradeModal } from './components/GradeModal';
import { CalendarWidget } from './components/CalendarWidget';
import { CalendarSettingsModal } from './components/CalendarSettingsModal';
import { ScannerModal } from './components/ScannerModal';
import { SettingsModal } from './components/SettingsModal';
import { FeedbackFooter } from './components/FeedbackFooter';
import { SimulatorModal } from './components/SimulatorModal';
import { StatsModal } from './components/StatsModal';
import { SharePage } from './pages/SharePage';

export const App: React.FC = () => {
  // Check if viewing a public share link (/share/:token)
  const shareMatch = window.location.pathname.match(/^\/share\/([^/]+)$/);
  if (shareMatch) {
    return <SharePage token={shareMatch[1]} />;
  }

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('rsnm_theme') as 'dark' | 'light') || 'dark';
  });
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [onlyPromotion, setOnlyPromotion] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Modals
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; subject: Subject | null }>({
    open: false,
    subject: null,
  });
  const [gradeModal, setGradeModal] = useState<{
    open: boolean;
    grade: Grade | null;
    defaultSubjectId?: number;
    defaultDate?: string;
    defaultNote?: string;
    defaultType?: GradeType;
    calendarEventUid?: string | null;
  }>({ open: false, grade: null });
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [simulatorModal, setSimulatorModal] = useState<{ open: boolean; subjectId?: number }>({
    open: false,
  });
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'all' | 'promo' | 'graded' | 'risk'>('all');
  const [subjectSort, setSubjectSort] = useState<'default' | 'worst' | 'best' | 'az'>('default');
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    tab: 'profile' | 'push' | 'backup' | 'share';
  }>({ open: false, tab: 'profile' });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rsnm_theme', theme);
  }, [theme]);

  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [subjRes, evRes] = await Promise.all([
      api<{ subjects: Subject[]; grades: Grade[] }>('/subjects'),
      api<{ events: CalendarEvent[] }>('/calendar/events'),
    ]);
    setSubjects(subjRes.subjects);
    setGrades(subjRes.grades);
    setEvents(evRes.events);
  }, [user]);

  useEffect(() => {
    if (user) {
      loadData().catch(() => {});
    }
  }, [user, loadData]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api('/calendar/sync', { method: 'POST' });
      await loadData();
    } finally {
      setSyncing(false);
    }
  };

  const handleSeedDefaults = async () => {
    await api('/subjects/seed-defaults', { method: 'POST' });
    await loadData();
  };

  const handleLogout = async () => {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    setSubjects([]);
    setGrades([]);
    setEvents([]);
  };

  const handleQuickAddGradeFromEvent = (ev: CalendarEvent) => {
    const matchedSubject = subjects.find(
      (s) => s.short_name.toLowerCase() === ev.subject_hint.toLowerCase()
    );
    const titleLower = ev.title.toLowerCase();
    const detectedType: GradeType = titleLower.includes('schulaufgabe')
      ? 'Schulaufgabe'
      : titleLower.includes('kurzarbeit')
      ? 'Kurzarbeit'
      : titleLower.includes('stegreif') || titleLower.includes('ex')
      ? 'Stegreifaufgabe (Ex)'
      : 'Schulaufgabe';

    setGradeModal({
      open: true,
      grade: null,
      defaultSubjectId: matchedSubject?.id || subjects[0]?.id,
      defaultDate: ev.start_date.slice(0, 10),
      defaultNote: ev.title,
      defaultType: detectedType,
      calendarEventUid: ev.uid,
    });
  };

  if (!authChecked) {
    return (
      <div className="auth-wrapper">
        <div className="mono">Initialisiere Realschul-Notenmanager...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuth={setUser} />;
  }

  const overallAvg = calcOverallAverage(subjects, grades, onlyPromotion);
  const upcomingExamsCount = events.filter(
    (e) => Boolean(e.is_exam) && new Date(e.start_date) >= new Date(new Date().setHours(0, 0, 0, 0))
  ).length;

  // Vorrückungs-Check (Bayerische Realschule RSO § 30)
  const promoRounded = subjects
    .filter((s) => Boolean(s.is_promotion_subject))
    .map((s) => {
      const avg = calcSubjectAverage(grades.filter((g) => g.subject_id === s.id));
      return avg !== null ? Math.min(6, Math.max(1, Math.round(avg))) : null;
    })
    .filter((v): v is number => v !== null);
  const fivesCount = promoRounded.filter((v) => v === 5).length;
  const sixesCount = promoRounded.filter((v) => v === 6).length;
  const promotionStatus =
    promoRounded.length === 0
      ? null
      : sixesCount >= 1 || fivesCount >= 2
      ? { level: 'error' as const, text: `VORRÜCKUNG GEFÄHRDET (${fivesCount}× Note 5, ${sixesCount}× Note 6 in Vorrückungsfächern)` }
      : fivesCount === 1
      ? { level: 'warn' as const, text: 'ACHTUNG: 1× Note 5 in einem Vorrückungsfach (noch versetzt, aber knapp)' }
      : { level: 'success' as const, text: 'VORRÜCKUNG SICHER — keine 5 oder 6 in Vorrückungsfächern' };

  // Filter & Sort subjects
  const visibleSubjects = subjects
    .filter((s) => {
      if (subjectFilter === 'promo' && !s.is_promotion_subject) return false;
      const subGrades = grades.filter((g) => g.subject_id === s.id);
      const avg = calcSubjectAverage(subGrades);
      if (subjectFilter === 'graded' && subGrades.length === 0) return false;
      if (subjectFilter === 'risk' && (avg === null || avg < 4.5)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.short_name.toLowerCase().includes(q) ||
          s.full_name.toLowerCase().includes(q) ||
          s.teacher.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (subjectSort === 'az') return a.full_name.localeCompare(b.full_name, 'de');
      if (subjectSort === 'worst' || subjectSort === 'best') {
        const avgA = calcSubjectAverage(grades.filter((g) => g.subject_id === a.id));
        const avgB = calcSubjectAverage(grades.filter((g) => g.subject_id === b.id));
        if (avgA === null && avgB === null) return 0;
        if (avgA === null) return 1;
        if (avgB === null) return -1;
        return subjectSort === 'worst' ? avgB - avgA : avgA - avgB;
      }
      return 0;
    });

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="status-dot" title="System online" />
          <span>REALSCHUL-NOTENMANAGER</span>
          <span className="brand-tag mono">{user.school_year}</span>
          {user.school_class && <span className="badge mono">{user.school_class}</span>}
        </div>

        <div className="topbar-actions">
          <button className="btn-sm" onClick={() => setSimulatorModal({ open: true })} disabled={subjects.length === 0}>
            <Calculator size={13} />
            <span>Rechner</span>
          </button>
          <button className="btn-sm" onClick={() => setStatsModalOpen(true)}>
            <BarChart3 size={13} />
            <span>Statistik</span>
          </button>
          <button className="btn-sm" onClick={() => setScannerModalOpen(true)}>
            <FileScan size={13} />
            <span>Zeugnis-Scanner</span>
          </button>
          <button className="btn-sm" onClick={() => setCalendarModalOpen(true)}>
            <Calendar size={13} />
            <span>iCal</span>
          </button>
          <button className="btn-sm" onClick={() => setSettingsModal({ open: true, tab: 'push' })}>
            <Bell size={13} />
            <span className="hide-mobile">Push</span>
          </button>
          <button className="btn-sm" onClick={() => setSettingsModal({ open: true, tab: 'share' })}>
            <Share2 size={13} />
            <span className="hide-mobile">Teilen</span>
          </button>
          <button className="btn-sm" onClick={() => setSettingsModal({ open: true, tab: 'profile' })}>
            <Settings size={13} />
          </button>
          <button
            className="btn-sm"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Design umschalten"
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>
          <button className="btn-sm" onClick={handleLogout} title="Abmelden">
            <LogOut size={13} />
          </button>
        </div>
      </header>

      <main className="container">
        {/* KPI Strip */}
        <div className="kpi-grid">
          <div className="kpi-cell">
            <div className="kpi-label">
              <span>Gesamtschnitt ({onlyPromotion ? 'Vorrückung' : 'Alle'})</span>
              <button
                className="btn-sm mono"
                style={{ padding: '1px 5px', fontSize: 10 }}
                onClick={() => setOnlyPromotion((v) => !v)}
              >
                {onlyPromotion ? 'NUR X' : 'ALLE'}
              </button>
            </div>
            <div className={`kpi-value mono ${overallAvg !== null ? getGradeColorClass(overallAvg) : ''}`}>
              {formatAvg(overallAvg)}
            </div>
          </div>

          <div className="kpi-cell">
            <div className="kpi-label">Fächer</div>
            <div className="kpi-value mono">{subjects.length}</div>
          </div>

          <div className="kpi-cell">
            <div className="kpi-label">Eingetragene Noten</div>
            <div className="kpi-value mono">{grades.length}</div>
          </div>

          <div className="kpi-cell">
            <div className="kpi-label">Anstehende Prüfungen</div>
            <div className="kpi-value mono" style={{ color: upcomingExamsCount > 0 ? 'var(--exam)' : undefined }}>
              {upcomingExamsCount}
            </div>
          </div>
        </div>

        {promotionStatus && (
          <div
            className={`alert ${
              promotionStatus.level === 'error'
                ? 'alert-error'
                : promotionStatus.level === 'warn'
                ? 'alert-warn'
                : 'alert-success'
            } mono`}
            style={{ marginBottom: 14, fontWeight: 600 }}
          >
            {promotionStatus.text}
          </div>
        )}

        {/* Main 2-Column Grid */}
        <div className="dashboard-grid">
          {/* Left: Subjects & Grades Table */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">Fächer & Notenübersicht</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn-sm mono"
                  onClick={handleSeedDefaults}
                  title="Bayerische Standardfächer (D, E, M, Ph, C, B, G, PuG, Sm, Mu, We) ergänzen"
                >
                  Standardfächer
                </button>
                <button
                  className="btn-sm"
                  onClick={() => setSubjectModal({ open: true, subject: null })}
                >
                  <Plus size={13} /> Fach
                </button>
                <button
                  className="btn-sm btn-primary"
                  disabled={subjects.length === 0}
                  onClick={() =>
                    setGradeModal({ open: true, grade: null, defaultSubjectId: subjects[0]?.id })
                  }
                >
                  <Plus size={13} /> Note eintragen
                </button>
              </div>
            </div>

            {subjects.length > 0 && (
              <div
                style={{
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                  background: 'var(--bg)',
                }}
              >
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Fach oder Lehrer suchen..."
                  style={{ flex: '1 1 160px', minHeight: 32 }}
                />
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value as 'all' | 'promo' | 'graded' | 'risk')}
                  style={{ minHeight: 32 }}
                >
                  <option value="all">Alle Fächer</option>
                  <option value="promo">Nur Vorrückung (X)</option>
                  <option value="graded">Nur mit Noten</option>
                  <option value="risk">Gefährdet (≥ 4,5)</option>
                </select>
                <select
                  value={subjectSort}
                  onChange={(e) => setSubjectSort(e.target.value as 'default' | 'worst' | 'best' | 'az')}
                  style={{ minHeight: 32 }}
                >
                  <option value="default">Sort: Standard</option>
                  <option value="worst">Schlechteste zuerst</option>
                  <option value="best">Beste zuerst</option>
                  <option value="az">Alphabetisch A–Z</option>
                </select>
              </div>
            )}

            {subjects.length === 0 ? (
              <div className="panel-body" style={{ color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  Noch keine Fächer angelegt. Lade direkt die bayerischen Realschul-Standardfächer oder scanne deinen Zwischenbericht.
                </div>
                <div>
                  <button className="btn-primary" onClick={handleSeedDefaults}>
                    Bayerische Standardfächer laden (D, E, M, Ph, C, B, G, PuG, Sm, Mu, We)
                  </button>
                </div>
              </div>
            ) : (
              <>
              <div className="desktop-only" style={{ overflowX: 'auto' }}>
                <table className="subject-table">
                  <thead>
                    <tr>
                      <th style={{ width: 64 }}>Kürzel</th>
                      <th>Fach</th>
                      <th className="hide-mobile" style={{ width: 52 }}>Vorr.</th>
                      <th>Noten (Klick zum Bearbeiten)</th>
                      <th style={{ textAlign: 'right', width: 96 }}>Ø Schnitt</th>
                      <th className="hide-mobile" style={{ textAlign: 'center', width: 52 }}>Zgn.</th>
                      <th style={{ textAlign: 'right', width: 104 }}>Aktionen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSubjects.map((s) => {
                      const subGrades = grades.filter((g) => g.subject_id === s.id);
                      const avg = calcSubjectAverage(subGrades);
                      const rounded = avg !== null ? Math.min(6, Math.max(1, Math.round(avg))) : null;
                      const isKippe = avg !== null && Math.abs((avg % 1) - 0.5) <= 0.05;
                      const barPct = avg !== null ? Math.max(8, Math.min(100, ((6 - avg) / 5) * 100)) : 0;
                      return (
                        <tr key={s.id}>
                          <td>
                            <button
                              className="btn-sm mono"
                              style={{ fontWeight: 700, width: '100%' }}
                              onClick={() => setSubjectModal({ open: true, subject: s })}
                              title="Fach bearbeiten"
                            >
                              {s.short_name}
                            </button>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{s.full_name}</div>
                            {s.teacher && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.teacher}</div>
                            )}
                          </td>
                          <td className="hide-mobile mono">
                            {s.is_promotion_subject ? (
                              <span className="badge badge-promo">X</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>–</span>
                            )}
                          </td>
                          <td>
                            <div className="grade-list">
                              {subGrades.length === 0 ? (
                                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>–</span>
                              ) : (
                                subGrades.map((g) => (
                                  <button
                                    key={g.id}
                                    type="button"
                                    className="grade-chip mono"
                                    title={`${g.type} (×${g.weight}) am ${g.date}${g.note ? ` — ${g.note}` : ''}`}
                                    onClick={() => setGradeModal({ open: true, grade: g })}
                                  >
                                    <span className={`grade-val ${getGradeColorClass(g.value)}`}>
                                      {g.value}
                                    </span>
                                    <span className="grade-meta">
                                      {getGradeShortLabel(g.type)}×{g.weight}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          </td>
                          <td
                            className={`mono ${avg !== null ? getGradeColorClass(avg) : ''}`}
                            style={{ textAlign: 'right', fontWeight: 700, fontSize: 14 }}
                          >
                            <div>
                              {formatAvg(avg)}
                              {isKippe && <span className="kippe-tag">KIPPE</span>}
                            </div>
                            {avg !== null && (
                              <div className="avg-bar-track">
                                <div
                                  className="avg-bar-fill"
                                  style={{
                                    width: `${barPct}%`,
                                    background: `var(--${getGradeColorClass(avg)})`,
                                  }}
                                />
                              </div>
                            )}
                          </td>
                          <td className="hide-mobile" style={{ textAlign: 'center' }}>
                            {rounded !== null ? (
                              <span className={`zeugnis-box mono ${getGradeColorClass(rounded)}`}>
                                {rounded}
                              </span>
                            ) : (
                              <span className="mono" style={{ color: 'var(--text-muted)' }}>–</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: 4 }}>
                              <button
                                className="btn-sm"
                                title="Fach bearbeiten / löschen"
                                onClick={() => setSubjectModal({ open: true, subject: s })}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                className="btn-sm"
                                title="Notenrechner für dieses Fach"
                                onClick={() => setSimulatorModal({ open: true, subjectId: s.id })}
                              >
                                <Calculator size={12} />
                              </button>
                              <button
                                className="btn-sm btn-primary"
                                title="Note hinzufügen"
                                onClick={() =>
                                  setGradeModal({ open: true, grade: null, defaultSubjectId: s.id })
                                }
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mobile-only mobile-subject-list">
                {visibleSubjects.map((s) => {
                  const subGrades = grades.filter((g) => g.subject_id === s.id);
                  const avg = calcSubjectAverage(subGrades);
                  const rounded = avg !== null ? Math.min(6, Math.max(1, Math.round(avg))) : null;
                  const isKippe = avg !== null && Math.abs((avg % 1) - 0.5) <= 0.05;
                  return (
                    <div key={s.id} className="mobile-subject-card">
                      <div className="mobile-subject-top">
                        <div className="mobile-subject-left">
                          <button
                            className="btn-sm mono"
                            style={{ fontWeight: 700, minWidth: 44 }}
                            onClick={() => setSubjectModal({ open: true, subject: s })}
                          >
                            {s.short_name}
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {s.full_name}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {s.is_promotion_subject ? 'Vorrückung (X)' : 'Nebenfach'}
                              {s.teacher ? ` · ${s.teacher}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="mobile-subject-right">
                          <div style={{ textAlign: 'right' }}>
                            <div className={`mono ${avg !== null ? getGradeColorClass(avg) : ''}`} style={{ fontWeight: 700, fontSize: 15 }}>
                              Ø {formatAvg(avg)}
                            </div>
                            {isKippe && <span className="kippe-tag">KIPPE</span>}
                          </div>
                          {rounded !== null && (
                            <span className={`zeugnis-box mono ${getGradeColorClass(rounded)}`}>
                              {rounded}
                            </span>
                          )}
                          <button
                            className="btn-sm"
                            style={{ minWidth: 34 }}
                            title="Fach bearbeiten"
                            onClick={() => setSubjectModal({ open: true, subject: s })}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            className="btn-sm btn-primary"
                            style={{ minWidth: 36 }}
                            onClick={() =>
                              setGradeModal({ open: true, grade: null, defaultSubjectId: s.id })
                            }
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="grade-list">
                        {subGrades.length === 0 ? (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Noch keine Noten</span>
                        ) : (
                          subGrades.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              className="grade-chip mono"
                              onClick={() => setGradeModal({ open: true, grade: g })}
                            >
                              <span className={`grade-val ${getGradeColorClass(g.value)}`}>
                                {g.value}
                              </span>
                              <span className="grade-meta">
                                {getGradeShortLabel(g.type)}×{g.weight}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            )}
          </div>

          {/* Right: Upcoming Events Widget */}
          <CalendarWidget
            events={events}
            subjects={subjects}
            syncing={syncing}
            onSync={handleSync}
            onOpenCalendarSettings={() => setCalendarModalOpen(true)}
            onQuickAddGrade={handleQuickAddGradeFromEvent}
          />
        </div>
      </main>

      <FeedbackFooter />

      {subjectModal.open && (
        <SubjectModal
          subject={subjectModal.subject}
          onClose={() => setSubjectModal({ open: false, subject: null })}
          onSaved={loadData}
        />
      )}

      {gradeModal.open && (
        <GradeModal
          subjects={subjects}
          grade={gradeModal.grade}
          defaultSubjectId={gradeModal.defaultSubjectId}
          defaultDate={gradeModal.defaultDate}
          defaultNote={gradeModal.defaultNote}
          defaultType={gradeModal.defaultType}
          calendarEventUid={gradeModal.calendarEventUid}
          onClose={() => setGradeModal({ open: false, grade: null })}
          onSaved={loadData}
        />
      )}

      {calendarModalOpen && (
        <CalendarSettingsModal
          onClose={() => setCalendarModalOpen(false)}
          onChanged={loadData}
        />
      )}

      {scannerModalOpen && (
        <ScannerModal
          onClose={() => setScannerModalOpen(false)}
          onImported={loadData}
        />
      )}

      {settingsModal.open && (
        <SettingsModal
          user={user}
          subjects={subjects}
          grades={grades}
          initialTab={settingsModal.tab}
          onClose={() => setSettingsModal((s) => ({ ...s, open: false }))}
          onUserUpdated={setUser}
          onDataChanged={loadData}
        />
      )}

      {simulatorModal.open && (
        <SimulatorModal
          subjects={subjects}
          grades={grades}
          initialSubjectId={simulatorModal.subjectId}
          onClose={() => setSimulatorModal({ open: false })}
        />
      )}

      {statsModalOpen && (
        <StatsModal
          subjects={subjects}
          grades={grades}
          onClose={() => setStatsModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
