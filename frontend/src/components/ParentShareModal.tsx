import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Plus, Trash2, Users, X } from 'lucide-react';
import { api } from '../lib/api';

interface ShareLinkRow {
  id: number;
  share_code: string;
  allow_scans: number;
  has_pin: number;
  expires_at: string | null;
  created_at: string;
}

interface Props {
  isLoggedIn?: boolean;
  onOpenParentView?: () => void;
  onCreateAccount?: () => void;
  onClose: () => void;
}

export const ParentShareModal: React.FC<Props> = ({
  isLoggedIn = true,
  onOpenParentView,
  onCreateAccount,
  onClose,
}) => {
  const [links, setLinks] = useState<ShareLinkRow[]>([]);
  const [pin, setPin] = useState('');
  const [allowScans, setAllowScans] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => {
    if (!isLoggedIn) return;
    api<{ links: ShareLinkRow[] }>('/shared/my-links')
      .then((res) => setLinks(res.links))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [isLoggedIn]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) return;
    setMsg('');
    await api('/shared/create', {
      method: 'POST',
      body: JSON.stringify({ pin, allow_scans: allowScans }),
    });
    setPin('');
    setMsg('Neuer 6-stelliger Eltern-Kopplungscode wurde erstellt.');
    load();
  };

  const handleDelete = async (id: number) => {
    await api(`/shared/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <Users size={15} /> Eltern &amp; Freigabe (Schreibgeschützt)
          </span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Mit einem <strong>6-stelligen Kopplungscode</strong> oder Direktlink können Eltern deinen Notenstand und anstehende Prüfungen mitlesen — ohne dass Originalnoten versehentlich geändert werden können.
          </div>

          {!isLoggedIn ? (
            <div className="alert alert-warn" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <strong>Im Demo-Modus nur lokal gespeichert:</strong> Da deine Noten gerade nur in deinem Browser liegen, kann noch kein geräteübergreifender Eltern-Code erzeugt werden.
              </div>
              {onCreateAccount && (
                <div>
                  <button
                    type="button"
                    className="btn-sm btn-primary"
                    onClick={() => {
                      onClose();
                      onCreateAccount();
                    }}
                  >
                    Kostenloses Konto anlegen &amp; Eltern-Code erstellen
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {msg && <div className="alert alert-success">{msg}</div>}

              <form
                onSubmit={handleCreate}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 10,
                  background: 'var(--surface-alt)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Optionale PIN</label>
                    <input
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Leer lassen = ohne PIN"
                    />
                  </div>
                  <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={allowScans}
                        onChange={(e) => setAllowScans(e.target.checked)}
                      />
                      <span>Abgelegte Scans für Eltern sichtbar</span>
                    </label>
                  </div>
                </div>
                <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start' }}>
                  <Plus size={13} /> Neuen Kopplungscode generieren
                </button>
              </form>

              <div>
                <div className="form-label" style={{ marginBottom: 6 }}>
                  Aktive Freigabe-Codes ({links.length})
                </div>
                {links.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Noch keine aktiven Freigaben erstellt.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {links.map((l) => {
                      const url = `${window.location.origin}/app?role=parent&parentCode=${l.share_code}`;
                      return (
                        <div
                          key={l.id}
                          style={{
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '8px 10px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <strong
                              className="num"
                              style={{ fontSize: 16, letterSpacing: '0.08em', color: 'var(--primary)' }}
                            >
                              {l.share_code}
                            </strong>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {l.has_pin ? 'Mit PIN' : 'Ohne PIN'} · {l.allow_scans ? 'Scans sichtbar' : 'Ohne Scans'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn-sm"
                              onClick={() => {
                                navigator.clipboard.writeText(url);
                                setMsg(`Link für Code ${l.share_code} kopiert!`);
                              }}
                            >
                              <Copy size={12} /> Link kopieren
                            </button>
                            <button
                              type="button"
                              className="btn-sm btn-danger"
                              onClick={() => handleDelete(l.id)}
                              title="Widerrufen"
                            >
                              <Trash2 size={12} /> Widerrufen
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: onOpenParentView ? 'space-between' : 'flex-end' }}>
          {onOpenParentView && (
            <button
              type="button"
              className="btn-sm"
              onClick={() => {
                onClose();
                onOpenParentView();
              }}
            >
              <ExternalLink size={12} /> Eltern-Ansicht / Code eingeben öffnen
            </button>
          )}
          <button type="button" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
