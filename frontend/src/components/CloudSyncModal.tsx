import React, { useState } from 'react';
import { Cloud, CloudOff, Download, LogOut, Trash2, Upload, X } from 'lucide-react';
import { api } from '../lib/api';

export interface SyncStatus {
  authenticated: boolean;
  provider?: 'discord' | 'google';
  display_name?: string;
  providers: { discord: boolean; google: boolean };
  data: Record<string, unknown> | null;
  updated_at: string | null;
}

interface Props {
  syncStatus: SyncStatus;
  onUploadLocal: () => Promise<void>;
  onApplyCloud: (cloudData: Record<string, unknown>) => void;
  onRefreshStatus: () => Promise<void>;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<Props> = ({
  syncStatus,
  onUploadLocal,
  onApplyCloud,
  onRefreshStatus,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleUpload = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await onUploadLocal();
      await onRefreshStatus();
      setMsg({ type: 'success', text: 'Lokale Profile erfolgreich in die Cloud hochgeladen!' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Upload fehlgeschlagen' });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyCloud = () => {
    if (!syncStatus.data) return;
    onApplyCloud(syncStatus.data);
    setMsg({ type: 'success', text: 'Cloud-Stand wurde lokal übernommen!' });
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await api('/sync/logout', { method: 'POST' });
      await onRefreshStatus();
      setMsg({ type: 'success', text: 'Abgemeldet. Deine lokalen Daten bleiben vollständig erhalten.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        'Cloud-Konto und alle gespeicherten Cloud-Sync-Daten unwiderruflich vom Server löschen? Deine lokalen Daten im Browser bleiben erhalten.'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await api('/sync/account', { method: 'DELETE' });
      await onRefreshStatus();
      setMsg({ type: 'success', text: 'Cloud-Konto & alle Serverdaten wurden gelöscht.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            {syncStatus.authenticated ? <Cloud size={15} /> : <CloudOff size={15} />} Optionaler Cloud-Sync
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          {msg && (
            <div className={`alert ${msg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {msg.text}
            </div>
          )}

          {!syncStatus.authenticated ? (
            <>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Die App funktioniert standardmäßig <strong>100 % lokal</strong> ohne Login-Zwang. Wenn du deine Schulart-Profile & Einstellungen geräteübergreifend synchronisieren möchtest, verbinde optional Discord oder Google (es wird nur deine Provider-ID gespeichert — keine E-Mail, kein Tracking).
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <a
                  href="/auth/discord"
                  className="btn-primary"
                  style={{
                    padding: '9px 14px',
                    textAlign: 'center',
                    borderRadius: 'var(--radius-sm)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    opacity: syncStatus.providers.discord ? 1 : 0.55,
                    pointerEvents: syncStatus.providers.discord ? 'auto' : 'none',
                  }}
                >
                  Mit Discord verbinden {!syncStatus.providers.discord && '(noch nicht konfiguriert)'}
                </a>

                <a
                  href="/auth/google"
                  style={{
                    padding: '9px 14px',
                    textAlign: 'center',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-sm)',
                    color: 'var(--text)',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    opacity: syncStatus.providers.google ? 1 : 0.55,
                    pointerEvents: syncStatus.providers.google ? 'auto' : 'none',
                  }}
                >
                  Mit Google verbinden {!syncStatus.providers.google && '(noch nicht konfiguriert)'}
                </a>
              </div>
            </>
          ) : (
            <>
              <div className="alert alert-success">
                Verbunden via <strong>{syncStatus.provider === 'discord' ? 'Discord' : 'Google'}</strong> ({syncStatus.display_name})
                {syncStatus.updated_at && (
                  <div className="num" style={{ fontSize: 11, marginTop: 2 }}>
                    Letzter Sync: {new Date(syncStatus.updated_at + (syncStatus.updated_at.endsWith('Z') ? '' : 'Z')).toLocaleString('de-DE')}
                  </div>
                )}
              </div>

              <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Abgleich zwischen lokal & Cloud</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn-primary" onClick={handleUpload} disabled={busy}>
                    <Upload size={13} /> Lokale Profile in die Cloud hochladen
                  </button>
                  {syncStatus.data && (
                    <button type="button" onClick={handleApplyCloud} disabled={busy}>
                      <Download size={13} /> Bestehenden Cloud-Stand übernehmen
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <button type="button" onClick={handleLogout} disabled={busy}>
                  <LogOut size={13} /> Abmelden (lokale Daten behalten)
                </button>
                <button type="button" className="btn-danger" onClick={handleDeleteAccount} disabled={busy}>
                  <Trash2 size={13} /> Cloud-Konto & alle Serverdaten unwiderruflich löschen
                </button>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
