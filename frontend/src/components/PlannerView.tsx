import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckSquare, Clock, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Subject } from '../types';
import { TaskItem } from './TasksModal';

export interface TimetableEntry {
  id: number;
  day_of_week: number;
  period: number;
  subject_short: string;
  room: string;
  teacher: string;
}

interface Props {
  isLoggedIn: boolean;
  subjects: Subject[];
  initialTab?: 'timetable' | 'tasks';
  onTasksCountChanged: (openCount: number) => void;
}

const LOCAL_TIMETABLE_KEY = 'rsnm_local_timetable';
const LOCAL_TASKS_KEY = 'rsnm_local_tasks';

const DAYS = [
  { id: 1, label: 'Montag', short: 'Mo' },
  { id: 2, label: 'Dienstag', short: 'Di' },
  { id: 3, label: 'Mittwoch', short: 'Mi' },
  { id: 4, label: 'Donnerstag', short: 'Do' },
  { id: 5, label: 'Freitag', short: 'Fr' },
];

const PERIOD_TIMES: Record<number, string> = {
  1: '08:00–08:45',
  2: '08:45–09:30',
  3: '09:45–10:30',
  4: '10:30–11:15',
  5: '11:30–12:15',
  6: '12:15–13:00',
  7: '13:10–13:55',
  8: '13:55–14:40',
};

const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

function loadLocalTimetable(): TimetableEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_TIMETABLE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalTimetable(entries: TimetableEntry[]) {
  localStorage.setItem(LOCAL_TIMETABLE_KEY, JSON.stringify(entries));
}

export function loadLocalTasks(): TaskItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_TASKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalTasks(tasks: TaskItem[]) {
  localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(tasks));
}

export const PlannerView: React.FC<Props> = ({
  isLoggedIn,
  subjects,
  initialTab = 'timetable',
  onTasksCountChanged,
}) => {
  const [tab, setTab] = useState<'timetable' | 'tasks'>(initialTab);

  // Timetable state
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [selected, setSelected] = useState<{ day: number; period: number } | null>(null);
  const [subjectShort, setSubjectShort] = useState('');
  const [room, setRoom] = useState('');
  const [teacher, setTeacher] = useState('');
  const [savingCell, setSavingCell] = useState(false);

  // Tasks state
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [taskFilter, setTaskFilter] = useState<'open' | 'done' | 'all'>('open');
  const [taskSubject, setTaskSubject] = useState(subjects[0]?.short_name || '');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState<'normal' | 'hoch'>('normal');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const todayDow = new Date().getDay(); // 1=Mo..5=Fr
  const todayIso = useMemo(() => {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }, []);

  const loadAll = useCallback(async () => {
    if (isLoggedIn) {
      try {
        const [ttRes, tRes] = await Promise.all([
          api<{ entries: TimetableEntry[] }>('/planner/timetable'),
          api<{ tasks: TaskItem[] }>('/planner/tasks'),
        ]);
        setEntries(ttRes.entries);
        setTasks(tRes.tasks);
        onTasksCountChanged(tRes.tasks.filter((t) => !t.done).length);
      } catch {
        // ignore network hiccup
      }
    } else {
      const tt = loadLocalTimetable();
      const ts = loadLocalTasks();
      setEntries(tt);
      setTasks(ts);
      onTasksCountChanged(ts.filter((t) => !t.done).length);
    }
  }, [isLoggedIn, onTasksCountChanged]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const getEntry = (day: number, period: number) =>
    entries.find((e) => e.day_of_week === day && e.period === period);

  const openCell = (day: number, period: number) => {
    const existing = getEntry(day, period);
    setSelected({ day, period });
    setSubjectShort(existing?.subject_short || subjects[0]?.short_name || '');
    setRoom(existing?.room || '');
    setTeacher(existing?.teacher || existing?.subject_short ? existing.teacher : subjects[0]?.teacher || '');
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !subjectShort.trim()) return;
    setSavingCell(true);
    try {
      if (isLoggedIn) {
        await api('/planner/timetable', {
          method: 'PUT',
          body: JSON.stringify({
            day_of_week: selected.day,
            period: selected.period,
            subject_short: subjectShort.trim(),
            room: room.trim(),
            teacher: teacher.trim(),
          }),
        });
      } else {
        const next = entries.filter(
          (x) => !(x.day_of_week === selected.day && x.period === selected.period)
        );
        next.push({
          id: Date.now(),
          day_of_week: selected.day,
          period: selected.period,
          subject_short: subjectShort.trim(),
          room: room.trim(),
          teacher: teacher.trim(),
        });
        saveLocalTimetable(next);
      }
      setSelected(null);
      await loadAll();
    } finally {
      setSavingCell(false);
    }
  };

  const handleDeleteCell = async () => {
    if (!selected) return;
    if (isLoggedIn) {
      await api(`/planner/timetable/${selected.day}/${selected.period}`, { method: 'DELETE' });
    } else {
      const next = entries.filter(
        (x) => !(x.day_of_week === selected.day && x.period === selected.period)
      );
      saveLocalTimetable(next);
    }
    setSelected(null);
    await loadAll();
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    if (isLoggedIn) {
      await api('/planner/tasks', {
        method: 'POST',
        body: JSON.stringify({
          subject_short: taskSubject,
          title: taskTitle.trim(),
          due_date: taskDueDate,
          priority: taskPriority,
        }),
      });
    } else {
      const next: TaskItem[] = [
        {
          id: Date.now(),
          subject_short: taskSubject,
          title: taskTitle.trim(),
          due_date: taskDueDate,
          priority: taskPriority,
          done: 0,
        },
        ...tasks,
      ];
      saveLocalTasks(next);
    }
    setTaskTitle('');
    await loadAll();
  };

  const handleToggleTask = async (t: TaskItem) => {
    if (isLoggedIn) {
      await api(`/planner/tasks/${t.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ done: !t.done }),
      });
    } else {
      const next = tasks.map((x) => (x.id === t.id ? { ...x, done: x.done ? 0 : 1 } : x));
      saveLocalTasks(next);
    }
    await loadAll();
  };

  const handleRemoveTask = async (id: number) => {
    if (isLoggedIn) {
      await api(`/planner/tasks/${id}`, { method: 'DELETE' });
    } else {
      const next = tasks.filter((x) => x.id !== id);
      saveLocalTasks(next);
    }
    await loadAll();
  };

  const todayLessons = entries
    .filter((e) => e.day_of_week === todayDow)
    .sort((a, b) => a.period - b.period);

  const openCount = tasks.filter((t) => !t.done).length;
  const doneCount = tasks.filter((t) => Boolean(t.done)).length;

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'open') return !t.done;
    if (taskFilter === 'done') return Boolean(t.done);
    return true;
  });

  const getDueBadge = (dueDate: string, done: number) => {
    if (!dueDate) return null;
    if (done) return { label: new Date(dueDate + 'T00:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }), cls: 'badge' };
    if (dueDate < todayIso) return { label: 'Überfällig', cls: 'badge badge-bad' };
    if (dueDate === todayIso) return { label: 'Heute', cls: 'badge badge-warn' };
    const tom = new Date(todayIso + 'T00:00:00');
    tom.setDate(tom.getDate() + 1);
    const tomIso = tom.toISOString().slice(0, 10);
    if (dueDate === tomIso) return { label: 'Morgen', cls: 'badge badge-primary' };
    return {
      label: new Date(dueDate + 'T00:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
      cls: 'badge',
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Tabs */}
      <div className="sm-planner-tabs">
        <button
          type="button"
          className={`btn-sm ${tab === 'timetable' ? 'btn-primary' : ''}`}
          onClick={() => setTab('timetable')}
        >
          <Clock size={13} /> Wochen-Stundenplan ({entries.length} Std.)
        </button>
        <button
          type="button"
          className={`btn-sm ${tab === 'tasks' ? 'btn-primary' : ''}`}
          onClick={() => setTab('tasks')}
        >
          <CheckSquare size={13} /> Hausaufgaben &amp; Aufgaben ({openCount} offen)
        </button>
        {!isLoggedIn && (
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 'auto' }}>
            Lokal-Modus: Änderungen werden automatisch in deinem Browser gespeichert.
          </span>
        )}
      </div>

      {tab === 'timetable' && (
        <section className="panel">
          <div className="panel-header">
            <span className="panel-title">
              <Clock size={16} /> Dein Stundenplan (Montag–Freitag)
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Klick auf eine Zelle, um Fach, Raum &amp; Lehrkraft einzutragen
            </span>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {todayDow >= 1 && todayDow <= 5 && (
              <div className="sm-today-strip">
                <strong>
                  <Calendar size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Heute ({DAYS.find((d) => d.id === todayDow)?.label}):
                </strong>
                {todayLessons.length === 0 ? (
                  <span style={{ color: 'var(--text-muted)' }}>
                    Noch keine Stunden für heute hinterlegt — klicke einfach unten in die Spalte „{DAYS.find((d) => d.id === todayDow)?.label}“.
                  </span>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {todayLessons.map((l) => (
                      <span key={l.id} className="badge badge-primary num">
                        {l.period}. Std {l.subject_short}
                        {l.room ? ` (${l.room})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selected && (
              <form
                onSubmit={handleSaveCell}
                style={{
                  border: '1px solid var(--primary)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 10,
                  background: 'var(--primary-soft)',
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <strong style={{ fontSize: 12.5, color: 'var(--primary)' }}>
                  {DAYS.find((d) => d.id === selected.day)?.short}, {selected.period}. Std ({PERIOD_TIMES[selected.period]}):
                </strong>
                <select
                  value={subjects.some((s) => s.short_name === subjectShort) ? subjectShort : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setSubjectShort(e.target.value);
                      const s = subjects.find((x) => x.short_name === e.target.value);
                      if (s?.teacher) setTeacher(s.teacher);
                    } else {
                      setSubjectShort('');
                    }
                  }}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.short_name}>
                      {s.short_name} – {s.full_name}
                    </option>
                  ))}
                  <option value="__custom__">Eigenes Kürzel...</option>
                </select>
                <input
                  value={subjectShort}
                  onChange={(e) => setSubjectShort(e.target.value)}
                  placeholder="Kürzel"
                  style={{ width: 78 }}
                  required
                />
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Raum (z. B. R204)"
                  style={{ width: 118 }}
                />
                <input
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  placeholder="Lehrkraft"
                  style={{ width: 124 }}
                />
                <button type="submit" className="btn-sm btn-primary" disabled={savingCell}>
                  {savingCell ? '...' : 'Speichern'}
                </button>
                {getEntry(selected.day, selected.period) && (
                  <button type="button" className="btn-sm btn-danger" onClick={handleDeleteCell} title="Stunde leeren">
                    <Trash2 size={12} />
                  </button>
                )}
                <button type="button" className="btn-sm" onClick={() => setSelected(null)}>
                  Abbrechen
                </button>
              </form>
            )}

            <div className="table-wrap" style={{ border: '1px solid var(--border)' }}>
              <table className="subject-table">
                <thead>
                  <tr>
                    <th style={{ width: 96 }}>Stunde</th>
                    {DAYS.map((d) => (
                      <th
                        key={d.id}
                        style={{
                          background: d.id === todayDow ? 'var(--primary-soft)' : undefined,
                          color: d.id === todayDow ? 'var(--primary)' : undefined,
                        }}
                      >
                        {d.label}
                        {d.id === todayDow && ' (Heute)'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERIODS.map((p) => (
                    <tr key={p}>
                      <td className="num">
                        <div style={{ fontWeight: 700, color: 'var(--text)' }}>{p}. Std</div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{PERIOD_TIMES[p]}</div>
                      </td>
                      {DAYS.map((d) => {
                        const e = getEntry(d.id, p);
                        const isSel = selected?.day === d.id && selected?.period === p;
                        return (
                          <td
                            key={d.id}
                            onClick={() => openCell(d.id, p)}
                            style={{
                              cursor: 'pointer',
                              borderLeft: '1px solid var(--border)',
                              background: isSel
                                ? 'var(--primary-soft)'
                                : d.id === todayDow
                                ? 'var(--surface-alt)'
                                : undefined,
                              minWidth: 112,
                            }}
                          >
                            {e ? (
                              <div>
                                <strong style={{ color: 'var(--primary)' }}>{e.subject_short}</strong>
                                {(e.room || e.teacher) && (
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {e.room}
                                    {e.room && e.teacher ? ' · ' : ''}
                                    {e.teacher}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span style={{ color: '#cbd5e1', fontSize: 11 }}>+ eintragen</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'tasks' && (
        <section className="panel">
          <div className="panel-header">
            <span className="panel-title">
              <CheckSquare size={16} /> Hausaufgaben &amp; Lern-Planer
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              {(
                [
                  ['open', `Offen (${openCount})`],
                  ['done', `Erledigt (${doneCount})`],
                  ['all', `Alle (${tasks.length})`],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  className={`btn-sm ${taskFilter === val ? 'btn-primary' : ''}`}
                  onClick={() => setTaskFilter(val)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <form
              onSubmit={handleAddTask}
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                padding: 10,
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <select
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                style={{ width: 98 }}
              >
                <option value="">Allgemein</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.short_name}>
                    {s.short_name}
                  </option>
                ))}
              </select>
              <input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="z. B. S. 42 Nr. 3a–c, Vokabeln Unit 4 oder für Ex lernen..."
                style={{ flex: '1 1 240px' }}
              />
              <input
                type="date"
                className="num"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                title="Fällig bis (optional)"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'normal' | 'hoch')}
              >
                <option value="normal">Normal</option>
                <option value="hoch">Wichtig!</option>
              </select>
              <button type="submit" className="btn-sm btn-primary">
                <Plus size={13} /> Aufgabe speichern
              </button>
            </form>

            {filteredTasks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                {taskFilter === 'open'
                  ? 'Alles erledigt — aktuell stehen keine offenen Hausaufgaben an.'
                  : 'Keine Einträge in dieser Ansicht.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredTasks.map((t) => {
                  const dueBadge = getDueBadge(t.due_date, t.done);
                  return (
                    <div
                      key={t.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '9px 12px',
                        border: '1px solid var(--border)',
                        borderLeft: `3px solid ${
                          t.done ? 'var(--good)' : t.priority === 'hoch' ? 'var(--bad)' : 'var(--primary)'
                        }`,
                        borderRadius: 'var(--radius-sm)',
                        background: t.done ? 'var(--surface-alt)' : 'var(--surface)',
                        opacity: t.done ? 0.68 : 1,
                      }}
                    >
                      <label className="checkbox-row" style={{ flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(t.done)}
                          onChange={() => handleToggleTask(t)}
                        />
                        <span style={{ textDecoration: t.done ? 'line-through' : 'none' }}>
                          {t.subject_short && (
                            <strong style={{ color: 'var(--primary)', marginRight: 6 }}>
                              [{t.subject_short}]
                            </strong>
                          )}
                          {t.title}
                        </span>
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {t.priority === 'hoch' && !t.done && (
                          <span className="badge badge-bad">Wichtig</span>
                        )}
                        {dueBadge && <span className={`${dueBadge.cls} num`}>{dueBadge.label}</span>}
                        <button
                          type="button"
                          className="btn-sm btn-danger"
                          onClick={() => handleRemoveTask(t.id)}
                          title="Löschen"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
