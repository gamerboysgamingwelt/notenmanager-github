import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { api } from '../lib/api';
import { FeedbackItem } from '../types';

export const FeedbackFooter: React.FC = () => {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [category, setCategory] = useState<'Vorschlag' | 'Bug-Report'>('Vorschlag');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  return (
    <footer className="footer-section">
      <div className="footer-inner">
        <div>
          <div className="panel-title" style={{ marginBottom: 10 }}>
            Vorschläge & Bug-Reports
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
                Vorschlag
              </button>
              <button
                type="button"
                className={category === 'Bug-Report' ? 'btn-primary' : ''}
                style={{ flex: 1 }}
                onClick={() => setCategory('Bug-Report')}
              >
                Bug-Report
              </button>
            </div>
            <input
              required
              minLength={3}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kurzer Titel..."
            />
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Beschreibung deines Vorschlags oder Fehlers..."
            />
            <button type="submit" className="btn-primary" disabled={sending}>
              <Send size={13} />
              {sending ? 'Sende...' : 'Absenden'}
            </button>
          </form>
        </div>

        <div>
          <div className="panel-title" style={{ marginBottom: 10 }}>
            Eingereichte Ideen & Meldungen ({items.length})
          </div>
          {items.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              Noch keine Einträge vorhanden.
            </div>
          ) : (
            <div className="feedback-list">
              {items.slice(0, 8).map((item) => (
                <div key={item.id} className="feedback-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                    <span className={`badge ${item.category === 'Bug-Report' ? 'badge-exam' : 'badge-info'}`}>
                      {item.category}
                    </span>
                    <span
                      className="badge mono"
                      style={{
                        color:
                          item.status === 'Umgesetzt'
                            ? 'var(--grade-1)'
                            : item.status === 'Geplant'
                            ? 'var(--event)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {item.status}
                    </span>
                  </div>
                  <strong style={{ fontSize: 13 }}>{item.title}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.description}</div>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {item.author_name} · {new Date(item.created_at + 'Z').toLocaleDateString('de-DE')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
