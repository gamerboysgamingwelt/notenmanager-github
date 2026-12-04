import React, { useState } from 'react';
import { Calendar, Plus, RefreshCw, Settings } from 'lucide-react';
import { CalendarEvent, Subject } from '../types';

interface Props {
  events: CalendarEvent[];
  subjects: Subject[];
  syncing: boolean;
  onSync: () => void;
  onOpenCalendarSettings: () => void;
  onQuickAddGrade: (ev: CalendarEvent) => void;
}

function getCountdownBadge(dateIso: string): { label: string; isPast: boolean; isSoon: boolean } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateIso);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diff < 0) return { label: `Vor ${Math.abs(diff)} T.`, isPast: true, isSoon: false };
  if (diff === 0) return { label: 'Heute', isPast: false, isSoon: true };
  if (diff === 1) return { label: 'Morgen', isPast: false, isSoon: true };
  if (diff <= 7) return { label: `In ${diff} Tagen`, isPast: false, isSoon: true };
  return { label: `In ${diff} T.`, isPast: false, isSoon: false };
}

function formatEventDate(ev: CalendarEvent): string {
  const d = new Date(ev.start_date);
  const datePart = d.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
  if (ev.all_day) return `${datePart} (Ganztägig)`;
  const timePart = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}

export const CalendarWidget: React.FC<Props> = ({
  events,
  syncing,
  onSync,
  onOpenCalendarSettings,
  onQuickAddGrade,
}) => {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcoming = events.filter((ev) => new Date(ev.start_date) >= today);
  const pastExams = events
    .filter((ev) => new Date(ev.start_date) < today && Boolean(ev.is_exam))
    .reverse();

  const list = tab === 'upcoming' ? upcoming.slice(0, 20) : pastExams.slice(0, 15);

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <Calendar size={14} />
          <span>Was steht an?</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="btn-sm" onClick={onSync} disabled={syncing} title="Jetzt syncen">
            <RefreshCw size={12} />
            <span>{syncing ? 'Sync...' : 'Sync'}</span>
          </button>
          <button className="btn-sm" onClick={onOpenCalendarSettings} title="iCal-Kalender verwalten">
            <Settings size={12} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        <button
          style={{
            flex: 1,
            border: 'none',
            borderRight: '1px solid var(--border)',
            background: tab === 'upcoming' ? 'var(--surface)' : 'var(--surface-alt)',
            color: tab === 'upcoming' ? 'var(--accent)' : 'var(--text-muted)',
          }}
          onClick={() => setTab('upcoming')}
        >
          Anstehend ({upcoming.length})
        </button>
        <button
          style={{
            flex: 1,
            border: 'none',
            background: tab === 'past' ? 'var(--surface)' : 'var(--surface-alt)',
            color: tab === 'past' ? 'var(--exam)' : 'var(--text-muted)',
          }}
          onClick={() => setTab('past')}
        >
          Vergangene Prüfungen ({pastExams.length})
        </button>
      </div>

      <div className="event-list">
        {list.length === 0 ? (
          <div className="panel-body" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
            {tab === 'upcoming' ? (
              <>
                Keine anstehenden Termine gefunden.{' '}
                <button
                  type="button"
                  className="btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={onOpenCalendarSettings}
                >
                  Schulmanager-iCal verknüpfen
                </button>
              </>
            ) : (
              'Keine vergangenen Prüfungstermine in den letzten 30 Tagen.'
            )}
          </div>
        ) : (
          list.map((ev) => {
            const cd = getCountdownBadge(ev.start_date);
            return (
              <div
                key={ev.id}
                className="event-row"
                style={{ borderLeftColor: ev.is_exam ? 'var(--exam)' : ev.color || 'var(--external)' }}
              >
                <div className="event-top">
                  <span className="event-title">{ev.title}</span>
                  <span
                    className={`badge mono ${
                      ev.is_exam ? 'badge-exam' : cd.isSoon ? 'badge-event' : 'badge-info'
                    }`}
                  >
                    {cd.label}
                  </span>
                </div>
                <div className="event-meta">
                  <span className="mono">{formatEventDate(ev)}</span>
                  {ev.subject_hint && <span className="badge mono">{ev.subject_hint}</span>}
                  <span>{ev.category}</span>
                </div>
                {cd.isPast && Boolean(ev.is_exam) && (
                  <div style={{ marginTop: 4 }}>
                    {ev.has_grade ? (
                      <span className="badge" style={{ color: 'var(--grade-1)', borderColor: 'var(--grade-1)' }}>
                        Note eingetragen
                      </span>
                    ) : (
                      <button className="btn-sm btn-primary" onClick={() => onQuickAddGrade(ev)}>
                        <Plus size={12} />
                        Note eintragen
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
