import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Subject } from '../types';

export interface TaskItem {
  id: number;
  subject_short: string;
  title: string;
  due_date: string;
  priority: 'normal' | 'hoch';
  done: number;
}

interface Props {
  subjects: Subject[];
  onClose: () => void;
  onChanged: () => void;
}

export const TasksModal: React.FC<Props> = ({ subjects, onClose, onChanged }) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [subjectShort, setSubjectShort] = useState(subjects[0]?.short_name || '');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'normal' | 'hoch'>('normal');

  const load = () => {
    api<{ tasks: TaskItem[] }>('/planner/tasks')
      .then((res) => setTasks(res.tasks))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await api('/planner/tasks', {
      method: 'POST',
      body: JSON.stringify({
        subject_short: subjectShort,
        title,
        due_date: dueDate,
        priority,
      }),
    });
    setTitle('');
    load();
    onChanged();
  };

  const toggleDone = async (t: TaskItem) => {
    await api(`/planner/tasks/${t.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ done: !t.done }),
    });
    load();
    onChanged();
  };

  const removeTask = async (id: number) => {
    await api(`/planner/tasks/${id}`, { method: 'DELETE' });
    load();
    onChanged();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <CheckSquare size={15} /> Hausaufgaben & Lern-Planer
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <select
                value={subjectShort}
                onChange={(e) => setSubjectShort(e.target.value)}
                style={{ width: 95 }}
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
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. S. 42 Nr. 3a-c oder Vokabeln Unit 4 lernen"
                style={{ flex: '1 1 200px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="date"
                className="num"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <select value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'hoch')}>
                <option value="normal">Priorität: Normal</option>
                <option value="hoch">Priorität: Wichtig!</option>
              </select>
              <button type="submit" className="btn-primary" style={{ marginLeft: 'auto' }}>
                <Plus size={13} /> Hinzufügen
              </button>
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {tasks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                Keine Aufgaben eingetragen.
              </div>
            ) : (
              tasks.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    border: '1px solid var(--border)',
                    borderLeft: `3px solid ${
                      t.done ? 'var(--good)' : t.priority === 'hoch' ? 'var(--bad)' : 'var(--primary)'
                    }`,
                    borderRadius: 'var(--radius-sm)',
                    background: t.done ? 'var(--surface-alt)' : 'var(--surface)',
                    opacity: t.done ? 0.65 : 1,
                  }}
                >
                  <label className="checkbox-row" style={{ flex: 1 }}>
                    <input type="checkbox" checked={Boolean(t.done)} onChange={() => toggleDone(t)} />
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
                    {t.due_date && (
                      <span className="badge num">
                        {new Date(t.due_date + 'T00:00:00').toLocaleDateString('de-DE', {
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn-sm btn-danger"
                      onClick={() => removeTask(t.id)}
                      title="Löschen"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
