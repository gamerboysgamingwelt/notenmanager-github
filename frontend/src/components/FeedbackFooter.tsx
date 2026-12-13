import React, { useEffect, useState } from 'react';
import { Send, Shield, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { FeedbackItem } from '../types';
import { LegalModal } from './LegalModal';

interface Props {
  isAdmin?: boolean;
}

const STATUS_OPTIONS: FeedbackItem['status'][] = [
  'Neu',
  'In Arbeit',
  'Geplant',
  'Gefixt',
  'Umgesetzt',
  'Abgelehnt',
];

export const FeedbackFooter: React.FC<Props> = ({ isAdmin = false }) => {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [category, setCategory] = useState<'Vorschlag' | 'Bug-Report'>('Vorschlag');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [legalTab, setLegalTab] = useState<'datenschutz' | 'impressum' | null>(null);

  const loadFeedback = () => {
    api<{ items: FeedbackItem[] }>('/feedback')
      .then((res) => setItems(res.items))
      .catch(() => {});
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSending(true);
    try {
      await api('/feedback', {
        method: 'POST',
        body: JSON.stringify({ category, title, description }),
      });
      setTitle('');
      setDescription('');
      setMsg({ type: 'success', text: 'Danke! Dein Eintrag wurde gespeichert.' });
      loadFeedback();
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Senden fehlgeschlagen' });
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (id: number, status: FeedbackItem['status']) => {
    await api(`/feedback/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadFeedback();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Eintrag wirklich löschen?')) return;
    await api(`/feedback/${id}`, { method: 'DELETE' });
    loadFeedback();
  };

  const statusColor = (s: FeedbackItem['status']) => {
    if (s === 'Gefixt' || s === 'Umgesetzt') return 'var(--good)';
    if (s === 'In Arbeit' || s === 'Geplant') return 'var(--mid)';
    if (s === 'Abgelehnt') return 'var(--bad)';
    return 'var(--text-muted)';
  };

  return (
    <footer className="footer-section">
      <div className="footer-inner">
        <div>
          <div className="panel-title" style={{ marginBottom: 10 }}>
            Ideen, Wünsche &amp; Bug-Reports
          </div>
          {msg && (
            <div className={`alert ${msg.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 8 }}>
              {msg.text}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={category === 'Vorschlag' ? 'btn-primary' : ''}
                style={{ flex: 1 }}
                onClick={() => setCategory('Vorschlag')}
              >
                Idee / Wunsch
              </button>
              <button
                type="button"
                className={category === 'Bug-Report' ? 'btn-primary' : ''}
                style={{ flex: 1 }}
                onClick={() => setCategory('Bug-Report')}
              >
                Fehler melden
              </button>
            </div>
            <input
              required
              minLength={3}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Worum geht's kurz?"
            />
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Schreib uns gerne, was wir verbessern oder ergänzen können..."
            />
            <button type="submit" className="btn-primary" disabled={sending}>
              <Send size={13} />
              {sending ? 'Wird gesendet...' : 'Feedback absenden'}
            </button>
          </form>
        </div>

        <div>
          <div className="panel-title" style={{ marginBottom: 10 }}>
            <span>Rückmeldungen aus der Community ({items.length})</span>
            {isAdmin && (
              <span className="badge badge-primary">
                <Shield size={11} /> Admin aktiv
              </span>
            )}
          </div>
          {items.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
              Noch keine Einträge vorhanden — du kannst jederzeit den ersten Vorschlag da lassen.
            </div>
          ) : (
            <div className="feedback-list">
              {items.slice(0, 12).map((item) => (
                <div key={item.id} className="feedback-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                    <span className={`badge ${item.category === 'Bug-Report' ? 'badge-exam' : 'badge-primary'}`}>
                      {item.category}
                    </span>
                    {isAdmin ? (
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <select
                          value={item.status}
                          onChange={(e) => handleStatusChange(item.id, e.target.value as FeedbackItem['status'])}
                          style={{ padding: '2px 5px', fontSize: 11, minHeight: 24 }}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn-sm btn-danger"
                          style={{ padding: '2px 5px', minHeight: 24 }}
                          onClick={() => handleDelete(item.id)}
                          title="Löschen"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ) : (
                      <span className="badge num" style={{ color: statusColor(item.status) }}>
                        {item.status}
                      </span>
                    )}
                  </div>
                  <strong style={{ fontSize: 13 }}>{item.title}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.description}</div>
                  <div className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {item.author_name} · {new Date(item.created_at + 'Z').toLocaleDateString('de-DE')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DSGVO & Impressum Bar */}
      <div
        style={{
          maxWidth: 1380,
          margin: '18px auto 0',
          paddingTop: 12,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        <span>© {new Date().getFullYear()} Bayern Notenmanager · DSGVO-konform, ohne Tracker & Werbung</span>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            type="button"
            className="btn-sm"
            style={{ border: 'none', background: 'transparent', color: 'var(--primary)', padding: 0 }}
            onClick={() => setLegalTab('datenschutz')}
          >
            Datenschutz (DSGVO)
          </button>
          <button
            type="button"
            className="btn-sm"
            style={{ border: 'none', background: 'transparent', color: 'var(--primary)', padding: 0 }}
            onClick={() => setLegalTab('impressum')}
          >
            Impressum
          </button>
        </div>
      </div>

      {legalTab && <LegalModal tab={legalTab} onClose={() => setLegalTab(null)} />}
    </footer>
  );
};
