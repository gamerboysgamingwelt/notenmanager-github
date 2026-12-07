import React, { useEffect, useState } from 'react';
import { Clock, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Subject } from '../types';

interface TimetableEntry {
  id: number;
  day_of_week: number;
  period: number;
  subject_short: string;
  room: string;
  teacher: string;
}

interface Props {
  subjects: Subject[];
  onClose: () => void;
}

const DAYS = [
  { id: 1, label: 'Montag', short: 'Mo' },
  { id: 2, label: 'Dienstag', short: 'Di' },
  { id: 3, label: 'Mittwoch', short: 'Mi' },
  { id: 4, label: 'Donnerstag', short: 'Do' },
  { id: 5, label: 'Freitag', short: 'Fr' },
];

const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

export const TimetableModal: React.FC<Props> = ({ subjects, onClose }) => {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [selected, setSelected] = useState<{ day: number; period: number } | null>(null);
  const [subjectShort, setSubjectShort] = useState('');
  const [room, setRoom] = useState('');
  const [teacher, setTeacher] = useState('');
  const [saving, setSaving] = useState(false);

  const todayDow = new Date().getDay(); // 1=Mo..5=Fr

  const load = () => {
    api<{ entries: TimetableEntry[] }>('/planner/timetable')
      .then((res) => setEntries(res.entries))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const getEntry = (day: number, period: number) =>
    entries.find((e) => e.day_of_week === day && e.period === period);

  const openCell = (day: number, period: number) => {
    const existing = getEntry(day, period);
    setSelected({ day, period });
    setSubjectShort(existing?.subject_short || subjects[0]?.short_name || '');
    setRoom(existing?.room || '');
    setTeacher(existing?.teacher || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !subjectShort.trim()) return;
    setSaving(true);
    try {
      await api('/planner/timetable', {
        method: 'PUT',
        body: JSON.stringify({
          day_of_week: selected.day,
          period: selected.period,
          subject_short: subjectShort,
          room,
          teacher,
        }),
      });
      setSelected(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    await api(`/planner/timetable/${selected.day}/${selected.period}`, { method: 'DELETE' });
    setSelected(null);
    load();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <Clock size={15} /> Wochen-Stundenplan (Klick auf Feld zum Bearbeiten)
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          {selected && (
            <form
              onSubmit={handleSave}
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
              <strong style={{ fontSize: 12, color: 'var(--primary)' }}>
                {DAYS.find((d) => d.id === selected.day)?.short}, {selected.period}. Std:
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
                style={{ width: 76 }}
                required
              />
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Raum (z. B. 204)"
                style={{ width: 110 }}
              />
              <input
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                placeholder="Lehrkraft"
                style={{ width: 110 }}
              />
              <button type="submit" className="btn-sm btn-primary" disabled={saving}>
                Speichern
              </button>
              {getEntry(selected.day, selected.period) && (
                <button type="button" className="btn-sm btn-danger" onClick={handleDelete}>
                  <Trash2 size={12} />
                </button>
              )}
              <button type="button" className="btn-sm" onClick={() => setSelected(null)}>
                ×
              </button>
            </form>
          )}

          <div className="table-wrap">
            <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th style={{ width: 46 }}>Std.</th>
                  {DAYS.map((d) => (
                    <th
                      key={d.id}
                      style={{
                        background: d.id === todayDow ? 'var(--primary-soft)' : undefined,
                        color: d.id === todayDow ? 'var(--primary)' : undefined,
                      }}
                    >
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERIODS.map((p) => (
                  <tr key={p}>
                    <td className="num" style={{ fontWeight: 700, color: 'var(--text-muted)' }}>
                      {p}.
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
                              ? '#fafcff'
                              : undefined,
                            minWidth: 105,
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
                            <span style={{ color: '#cbd5e1', fontSize: 11 }}>+</span>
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

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
