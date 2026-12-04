import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { IcalFeed } from '../types';

interface Props {
  onClose: () => void;
  onChanged: () => void;
}

const CATEGORY_PRESETS = [
  { label: 'Gesamt-Kalender', category: 'Gesamt', color: '#e11d48' },
  { label: 'Prüfungen / Schulaufgaben', category: 'Prüfungen', color: '#e11d48' },
  { label: 'Schulische Veranstaltungen', category: 'Veranstaltungen', color: '#f97316' },
  { label: 'Externe Termine', category: 'Externe Termine', color: '#0ea5e9' },
  { label: 'Ferien / Feiertage', category: 'Ferien', color: '#22c55e' },
];

export const CalendarSettingsModal: React.FC<Props> = ({ onClose, onChanged }) => {
  const [feeds, setFeeds] = useState<IcalFeed[]>([]);
  const [showGuide, setShowGuide] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [label, setLabel] = useState('Schulmanager Gesamt');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('Gesamt');
  const [color, setColor] = useState('#e11d48');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadFeeds = async () => {
    const res = await api<{ feeds: IcalFeed[] }>('/calendar/feeds');
    setFeeds(res.feeds);
  };

  useEffect(() => {
    loadFeeds().catch(() => {});
  }, []);

  const handleTest = async () => {
    if (!url.trim()) return;
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await api<{ ok: boolean; count: number; error?: string }>('/calendar/feeds/test', {
        method: 'POST',
        body: JSON.stringify({ url }),
      });
      if (res.ok) {
        setStatusMsg({ type: 'success', text: `Verbindung erfolgreich! ${res.count} Termine gefunden.` });
      } else {
        setStatusMsg({ type: 'error', text: res.error || 'Feed konnte nicht geladen werden.' });
      }
    } catch (err: unknown) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Test fehlgeschlagen' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      if (editingId) {
        await api(`/calendar/feeds/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ label, url, category, color }),
        });
        setStatusMsg({ type: 'success', text: 'Kalender-Link aktualisiert und synchronisiert.' });
      } else {
        await api('/calendar/feeds', {
          method: 'POST',
          body: JSON.stringify({ label, url, category, color }),
        });
        setStatusMsg({ type: 'success', text: 'Kalender-Link hinzugefügt und synchronisiert.' });
      }
      setEditingId(null);
      setLabel('Schulmanager Gesamt');
      setUrl('');
      await loadFeeds();
      onChanged();
    } catch (err: unknown) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Speichern fehlgeschlagen' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (f: IcalFeed) => {
    setEditingId(f.id);
    setLabel(f.label);
    setUrl(f.url);
    setCategory(f.category);
    setColor(f.color);
    setStatusMsg(null);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Diesen Kalender-Link und seine Termine entfernen?')) return;
    await api(`/calendar/feeds/${id}`, { method: 'DELETE' });
    await loadFeeds();
    onChanged();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">Schulmanager-Online iCal-Kalender</span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          {/* Collapsible Step-by-Step Guide */}
          <div style={{ border: '1px solid var(--border)', background: 'var(--bg)' }}>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              style={{
                width: '100%',
                justifyContent: 'space-between',
                border: 'none',
                borderBottom: showGuide ? '1px solid var(--border)' : 'none',
                padding: '8px 12px',
              }}
            >
              <span style={{ fontWeight: 600 }}>
                So findest du deinen Link im Schulmanager Online
              </span>
              {showGuide ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {showGuide && (
              <div style={{ padding: '10px 14px', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <li>Im <strong>Schulmanager Online</strong> einloggen.</li>
                  <li>Im Menü links auf <strong>Kalender</strong> klicken.</li>
                  <li>Ganz nach unten zu <strong>&bdquo;Kalender exportieren&ldquo;</strong> scrollen.</li>
                  <li><strong>&bdquo;Kalender abonnieren&ldquo;</strong> auswählen.</li>
                  <li>
                    Den Link unter <strong>&bdquo;Um alle Kategorien in einem Kalender zu abonnieren&ldquo;</strong> (oder einzelne Kategorie-Links) kopieren und unten einfügen.
                  </li>
                </ol>
                <div className="alert alert-warn" style={{ marginTop: 4 }}>
                  <strong>Sicherheitshinweis:</strong> Dein iCal-Link enthält ein persönliches Sicherheits-Token. Teile diesen Link niemals öffentlich! Er wird hier ausschließlich in deinem Account gespeichert und alle 60 Minuten serverseitig synchronisiert.
                </div>
              </div>
            )}
          </div>

          {statusMsg && (
            <div className={`alert ${statusMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {statusMsg.text}
            </div>
          )}

          {/* Add / Edit Feed Form */}
          <form onSubmit={handleSave} style={{ border: '1px solid var(--border)', padding: 12 }}>
            <div className="form-label" style={{ marginBottom: 8 }}>
              {editingId ? 'Kalender-Link bearbeiten' : 'Neuen iCal-Link hinzufügen'}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
              {CATEGORY_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="btn-sm"
                  onClick={() => {
                    setLabel(p.label);
                    setCategory(p.category);
                    setColor(p.color);
                  }}
                >
                  <span style={{ width: 8, height: 8, background: p.color, display: 'inline-block' }} />
                  {p.label}
                </button>
              ))}
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Bezeichnung</label>
                <input
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="z. B. Schulmanager Prüfungen"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Kategorie & Farbe</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    style={{ width: 42, padding: 2 }}
                  />
                </div>
              </div>
              <div className="form-field full">
                <label className="form-label">iCal-URL (.ics / webcal://)</label>
                <input
                  required
                  className="mono"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://login.schulmanager-online.de/ical/calendar/..."
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setUrl('');
                  }}
                >
                  Abbrechen
                </button>
              )}
              <button type="button" onClick={handleTest} disabled={testing || !url.trim()}>
                <RefreshCw size={13} />
                {testing ? 'Teste...' : 'URL testen'}
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Speichere...' : editingId ? 'Aktualisieren' : 'Hinzufügen & Syncen'}
              </button>
            </div>
          </form>

          {/* Existing Feeds */}
          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Hinterlegte Kalender ({feeds.length})
            </div>
            {feeds.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                Noch keine iCal-Links hinterlegt.
              </div>
            ) : (
              <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
                <thead>
                  <tr>
                    <th>Bezeichnung</th>
                    <th>Kategorie</th>
                    <th>Letzter Sync</th>
                    <th style={{ textAlign: 'right' }}>Aktion</th>
                  </tr>
                </thead>
                <tbody>
                  {feeds.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 10, height: 10, background: f.color, display: 'inline-block' }} />
                          <strong>{f.label}</strong>
                        </div>
                        {f.last_error && (
                          <div style={{ color: 'var(--exam)', fontSize: 11 }}>{f.last_error}</div>
                        )}
                      </td>
                      <td>{f.category}</td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        {f.last_synced_at ? new Date(f.last_synced_at + 'Z').toLocaleString('de-DE') : 'Nie'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          <button className="btn-sm" onClick={() => handleEdit(f)}>
                            Bearbeiten
                          </button>
                          <button className="btn-sm btn-danger" onClick={() => handleDelete(f.id)}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
