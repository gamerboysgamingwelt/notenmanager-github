import React, { useEffect, useState } from 'react';
import { Bell, Copy, Download, Link2, Share2, Trash2, Upload, X } from 'lucide-react';
import { api } from '../lib/api';
import { buildTextExport } from '../lib/grades';
import { Grade, PushConfig, Subject, User } from '../types';

interface Props {
  user: User;
  subjects: Subject[];
  grades: Grade[];
  initialTab?: 'profile' | 'push' | 'backup' | 'share';
  onClose: () => void;
  onUserUpdated: (user: User) => void;
  onDataChanged: () => void;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const SettingsModal: React.FC<Props> = ({
  user,
  subjects,
  grades,
  initialTab = 'profile',
  onClose,
  onUserUpdated,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<'profile' | 'push' | 'backup' | 'share' | 'admin'>(initialTab);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile & Password
  const [name, setName] = useState(user.name);
  const [schoolClass, setSchoolClass] = useState(user.school_class);
  const [schoolYear, setSchoolYear] = useState(user.school_year);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Admin stats
  const [adminStats, setAdminStats] = useState<{
    users: number;
    subjects: number;
    grades: number;
    feeds: number;
    pushSubscriptions: number;
    feedbackOpen: number;
    uptimeSeconds: number;
  } | null>(null);
  const [adminUsers, setAdminUsers] = useState<
    Array<{
      id: number;
      email: string;
      name: string;
      school_class: string;
      school_type: string;
      subject_count: number;
      grade_count: number;
      created_at: string;
    }>
  >([]);

  // Push
  const [pushConfig, setPushConfig] = useState<PushConfig | null>(null);
  const [notify3d, setNotify3d] = useState(Boolean(user.notify_3d));
  const [notify1d, setNotify1d] = useState(Boolean(user.notify_1d));
  const [notifyDayOf, setNotifyDayOf] = useState(Boolean(user.notify_day_of));

  // Backup
  const [includeTokens, setIncludeTokens] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');

  // Share
  const [shareToken, setShareToken] = useState<string | null>(user.share_token);

  useEffect(() => {
    if (tab === 'push') {
      api<PushConfig>('/notifications/config')
        .then((cfg) => {
          setPushConfig(cfg);
          setNotify3d(cfg.settings.notify_3d);
          setNotify1d(cfg.settings.notify_1d);
          setNotifyDayOf(cfg.settings.notify_day_of);
        })
        .catch(() => {});
    }
    if (tab === 'admin' && user.is_admin) {
      api<typeof adminStats>('/auth/admin/stats')
        .then(setAdminStats)
        .catch(() => {});
      api<{ users: typeof adminUsers }>('/auth/admin/users')
        .then((res) => setAdminUsers(res.users))
        .catch(() => {});
    }
  }, [tab, user.is_admin]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setMsg({ type: 'success', text: 'Passwort erfolgreich geändert.' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Fehler beim Ändern' });
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await api<{ user: User }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, school_class: schoolClass, school_year: schoolYear }),
      });
      onUserUpdated(res.user);
      setMsg({ type: 'success', text: 'Profil gespeichert.' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Fehler' });
    }
  };

  const enablePush = async () => {
    setMsg(null);
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setMsg({ type: 'error', text: 'Dein Browser unterstützt keine Web-Push-Benachrichtigungen.' });
        return;
      }
      if (!pushConfig?.vapidPublicKey) {
        setMsg({ type: 'error', text: 'VAPID-Key nicht konfiguriert.' });
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setMsg({ type: 'error', text: 'Benachrichtigungs-Berechtigung wurde verweigert.' });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pushConfig.vapidPublicKey) as BufferSource,
      });
      await api('/notifications/subscribe', {
        method: 'POST',
        body: JSON.stringify(sub.toJSON()),
      });
      const updated = await api<PushConfig>('/notifications/config');
      setPushConfig(updated);
      setMsg({ type: 'success', text: 'Push-Benachrichtigungen für dieses Gerät aktiviert!' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Aktivierung fehlgeschlagen' });
    }
  };

  const savePushRules = async () => {
    setMsg(null);
    try {
      await api('/notifications/settings', {
        method: 'PUT',
        body: JSON.stringify({
          notify_3d: notify3d,
          notify_1d: notify1d,
          notify_day_of: notifyDayOf,
        }),
      });
      setMsg({ type: 'success', text: 'Erinnerungsregeln gespeichert.' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Fehler' });
    }
  };

  const sendTestPush = async () => {
    setMsg(null);
    try {
      await api('/notifications/test', { method: 'POST' });
      setMsg({ type: 'success', text: 'Test-Benachrichtigung gesendet!' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Fehler beim Senden' });
    }
  };

  const handleExportBackup = async () => {
    setMsg(null);
    try {
      const data = await api<Record<string, unknown>>(
        `/backup/export?includeTokens=${includeTokens ? 'true' : 'false'}`
      );
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `notenmanager-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg({ type: 'success', text: 'Backup erfolgreich heruntergeladen.' });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Export fehlgeschlagen' });
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await api<{ subjectsAdded: number; gradesAdded: number; feedsAdded: number }>(
        '/backup/import',
        {
          method: 'POST',
          body: JSON.stringify({ mode: importMode, data: json }),
        }
      );
      onDataChanged();
      setMsg({
        type: 'success',
        text: `Import abgeschlossen: ${res.subjectsAdded} Fächer, ${res.gradesAdded} Noten, ${res.feedsAdded} Kalender.`,
      });
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Ungültige Backup-Datei' });
    }
  };

  const handleTextExport = async () => {
    const text = buildTextExport(user.name, user.school_class, user.school_year, subjects, grades);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Notenübersicht', text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    setMsg({ type: 'success', text: 'Formatierte Notenübersicht in die Zwischenablage kopiert!' });
  };

  const generateShareLink = async () => {
    const res = await api<{ share_token: string }>('/auth/share-token', { method: 'POST' });
    setShareToken(res.share_token);
    onUserUpdated({ ...user, share_token: res.share_token });
    setMsg({ type: 'success', text: 'Schreibgeschützter Share-Link generiert.' });
  };

  const revokeShareLink = async () => {
    await api('/auth/share-token', { method: 'DELETE' });
    setShareToken(null);
    onUserUpdated({ ...user, share_token: null });
    setMsg({ type: 'success', text: 'Share-Link widerrufen.' });
  };

  const shareUrl = shareToken ? `${window.location.origin}/share/${shareToken}` : '';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">Einstellungen & Werkzeuge</span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
          {(
            [
              ['profile', 'Profil'],
              ['push', 'Push'],
              ['backup', 'Backup'],
              ['share', 'Teilen'],
              ...(user.is_admin ? ([['admin', 'Admin']] as const) : []),
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              style={{
                flex: 1,
                border: 'none',
                borderRight: '1px solid var(--border)',
                background: tab === key ? 'var(--surface)' : 'var(--surface-alt)',
                color: tab === key ? 'var(--accent)' : 'var(--text-muted)',
              }}
              onClick={() => {
                setTab(key);
                setMsg(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {msg && (
            <div className={`alert ${msg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {msg.text}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-field">
                <label className="form-label">Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label">Klasse</label>
                  <input value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)} placeholder="z. B. 9a" />
                </div>
                <div className="form-field">
                  <label className="form-label">Schuljahr</label>
                  <input className="mono" value={schoolYear} onChange={(e) => setSchoolYear(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  onClick={async () => {
                    if (!confirm('Account und ALLE gespeicherten Fächer, Noten und Kalender-Links unwiderruflich löschen (DSGVO Art. 17)?')) return;
                    await api('/auth/account', { method: 'DELETE' });
                    window.location.reload();
                  }}
                >
                  <Trash2 size={12} /> Account & Daten löschen (DSGVO)
                </button>
                <button type="submit" className="btn-primary">
                  Profil speichern
                </button>
              </div>
            </form>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={handleChangePassword}
              style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div className="form-label">Passwort ändern</div>
              <div className="form-grid">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Aktuelles Passwort"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Neues Passwort (mind. 6 Zeichen)"
                />
              </div>
              <button type="submit" className="btn-sm" style={{ alignSelf: 'flex-end' }}>
                Passwort aktualisieren
              </button>
            </form>
          )}

          {tab === 'admin' && user.is_admin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-label">Admin / Dev Live-Status (marc.tafelmeier@web.de)</div>
              {adminStats ? (
                <div className="form-grid">
                  <div className="feedback-card">
                    <span className="form-label">Registrierte Nutzer</span>
                    <strong className="num" style={{ fontSize: 22 }}>{adminStats.users}</strong>
                  </div>
                  <div className="feedback-card">
                    <span className="form-label">Fächer / Noten</span>
                    <strong className="num" style={{ fontSize: 22 }}>{adminStats.subjects} / {adminStats.grades}</strong>
                  </div>
                  <div className="feedback-card">
                    <span className="form-label">iCal-Feeds / Push-Geräte</span>
                    <strong className="num" style={{ fontSize: 22 }}>{adminStats.feeds} / {adminStats.pushSubscriptions}</strong>
                  </div>
                  <div className="feedback-card">
                    <span className="form-label">Offenes Feedback / Uptime</span>
                    <strong className="num" style={{ fontSize: 18 }}>
                      {adminStats.feedbackOpen} · {Math.floor(adminStats.uptimeSeconds / 60)} min
                    </strong>
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)' }}>Lade Server-Statistiken...</div>
              )}

              <div>
                <div className="form-label" style={{ marginBottom: 6 }}>
                  Alle registrierten Nutzer ({adminUsers.length})
                </div>
                <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--border)' }}>
                  <table className="subject-table">
                    <thead>
                      <tr>
                        <th>Name / E-Mail</th>
                        <th>Schulart / Kl.</th>
                        <th style={{ textAlign: 'right' }}>Fächer / Noten</th>
                        <th style={{ textAlign: 'right' }}>Registriert</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{u.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.email}</div>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            {u.school_type || 'realschule'}
                            {u.school_class ? ` · ${u.school_class}` : ''}
                          </td>
                          <td className="num" style={{ textAlign: 'right' }}>
                            {u.subject_count} / {u.grade_count}
                          </td>
                          <td className="num" style={{ textAlign: 'right', fontSize: 11 }}>
                            {new Date(u.created_at + 'Z').toLocaleDateString('de-DE')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'push' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)', padding: 10 }}>
                <div>
                  <strong>Web-Push-Benachrichtigungen</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Aktive Geräte: <span className="mono">{pushConfig?.subscriptionCount ?? 0}</span>
                  </div>
                </div>
                <button className="btn-primary" onClick={enablePush}>
                  <Bell size={13} /> Auf diesem Gerät aktivieren
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Erinnerungsregeln für Prüfungen & Termine</div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={notify3d} onChange={(e) => setNotify3d(e.target.checked)} />
                  <span>3 Tage vorher erinnern</span>
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={notify1d} onChange={(e) => setNotify1d(e.target.checked)} />
                  <span>1 Tag vorher erinnern</span>
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={notifyDayOf} onChange={(e) => setNotifyDayOf(e.target.checked)} />
                  <span>Am Prüfungstag morgens (ab 07:00 Uhr)</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button onClick={sendTestPush}>Test-Benachrichtigung senden</button>
                <button className="btn-primary" onClick={savePushRules}>
                  Regeln speichern
                </button>
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ border: '1px solid var(--border)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Backup herunterladen (.json)</div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={includeTokens}
                    onChange={(e) => setIncludeTokens(e.target.checked)}
                  />
                  <span>iCal-Links inkl. persönlichem Token exportieren</span>
                </label>
                <button className="btn-primary" style={{ alignSelf: 'flex-start' }} onClick={handleExportBackup}>
                  <Download size={14} /> JSON-Backup exportieren
                </button>
              </div>

              <div style={{ border: '1px solid var(--border)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Backup wiederherstellen (.json)</div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <label className="checkbox-row">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                    />
                    <span>Nur neue Einträge hinzufügen (Merge)</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'overwrite'}
                      onChange={() => setImportMode('overwrite')}
                    />
                    <span>Bestehende Daten überschreiben</span>
                  </label>
                </div>
                <label className="btn-sm" style={{ alignSelf: 'flex-start', border: '1px solid var(--border-strong)', padding: '6px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Upload size={14} /> JSON-Datei auswählen & importieren
                  <input type="file" accept="application/json" onChange={handleImportBackup} style={{ display: 'none' }} />
                </label>
              </div>
            </div>
          )}

          {tab === 'share' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ border: '1px solid var(--border)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Text-Export (Zwischenablage / Teilen)</div>
                <button className="btn-primary" style={{ alignSelf: 'flex-start' }} onClick={handleTextExport}>
                  <Share2 size={14} /> Notenübersicht kopieren / teilen
                </button>
              </div>

              <div style={{ border: '1px solid var(--border)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Schreibgeschützter Freigabe-Link (für Eltern / Freunde)</div>
                {shareToken ? (
                  <>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input readOnly className="mono" value={shareUrl} style={{ flex: 1 }} />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(shareUrl);
                          setMsg({ type: 'success', text: 'Share-Link kopiert!' });
                        }}
                      >
                        <Copy size={13} /> Kopieren
                      </button>
                    </div>
                    <button className="btn-danger btn-sm" style={{ alignSelf: 'flex-start' }} onClick={revokeShareLink}>
                      <Trash2 size={12} /> Link widerrufen
                    </button>
                  </>
                ) : (
                  <button style={{ alignSelf: 'flex-start' }} onClick={generateShareLink}>
                    <Link2 size={14} /> Share-Link generieren
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
