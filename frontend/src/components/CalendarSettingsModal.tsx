import React, { useEffect, useState } from 'react';
import { RefreshCw, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { fetchIcalViaProxy, getPortalOption, PORTAL_OPTIONS } from '../lib/portals';
import { IcalFeed, PortalId, ProfileCalendarFeed, SchoolProfile } from '../types';

interface Props {
  activeProfile: SchoolProfile;
  isAuthenticated: boolean;
  onUpdateProfileCalendar: (portal: PortalId, feeds: ProfileCalendarFeed[]) => void;
  onClose: () => void;
  onChanged: () => void;
}

const CATEGORY_PRESETS = [
  { label: 'Gesamt-Kalender', category: 'Gesamt', color: '#005a9e' },
  { label: 'Schulaufgabenplan', category: 'Prüfungen', color: '#dc2626' },
  { label: 'Allgemeiner Schulkalender', category: 'Veranstaltungen', color: '#d97706' },
  { label: 'Ferien / Feiertage', category: 'Ferien', color: '#16a34a' },
];

export const CalendarSettingsModal: React.FC<Props> = ({
  activeProfile,
  isAuthenticated,
  onUpdateProfileCalendar,
  onClose,
  onChanged,
}) => {
  const [selectedPortal, setSelectedPortal] = useState<PortalId>(
    activeProfile.calendarPortal || 'schulmanager'
  );
  const [profileFeeds, setProfileFeeds] = useState<ProfileCalendarFeed[]>(
    activeProfile.calendarFeeds || []
  );
  const [serverFeeds, setServerFeeds] = useState<IcalFeed[]>([]);

  const portalCfg = getPortalOption(selectedPortal);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState(portalCfg.defaultLabel || 'Schulkalender');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('Gesamt');
  const [color, setColor] = useState('#005a9e');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'warn' | 'error';
    text: string;
  } | null>(null);

  const loadServerFeeds = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api<{ feeds: IcalFeed[] }>('/calendar/feeds');
      setServerFeeds(res.feeds.filter((f) => !f.url.startsWith('manual://')));
    } catch {
      // ignore if offline or guest
    }
  };

  useEffect(() => {
    loadServerFeeds();
  }, [isAuthenticated]);

  const handlePortalChange = (nextPortal: PortalId) => {
    setSelectedPortal(nextPortal);
    setStatusMsg(null);
    const opt = getPortalOption(nextPortal);
    if (!editingId && opt.defaultLabel) {
      setLabel(opt.defaultLabel);
    }
    onUpdateProfileCalendar(nextPortal, profileFeeds);
  };

  const handleTest = async () => {
    if (!url.trim()) return;
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetchIcalViaProxy(url, category, true);
      if (res.ok) {
        if (res.outdatedWarning && res.outdatedMessage) {
          setStatusMsg({ type: 'warn', text: res.outdatedMessage });
        } else {
          setStatusMsg({
            type: 'success',
            text: `Verbindung erfolgreich: ${res.count} Einträge gefunden (${res.upcomingCount} bevorstehend, ${res.examCount} als Prüfung erkannt).`,
          });
        }
      } else {
        setStatusMsg({ type: 'error', text: res.error || 'Feed konnte nicht geladen werden.' });
      }
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verbindungstest fehlgeschlagen.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    const cleanLabel = label.trim() || portalCfg.defaultLabel || 'Schulkalender';
    if (!cleanUrl) return;

    setSaving(true);
    setStatusMsg(null);
    try {
      // Vorab über Backend-Proxy prüfen, um klare Rückmeldung (inkl. veralteter Feeds) zu geben
      const check = await fetchIcalViaProxy(cleanUrl, category, true);
      if (!check.ok) {
        setStatusMsg({ type: 'error', text: check.error || 'Kalender-URL konnte nicht abgerufen werden.' });
        setSaving(false);
        return;
      }

      // 1. Im Schülerprofil (localStorage + Cloud-Sync JSON) speichern
      let nextFeeds: ProfileCalendarFeed[];
      if (editingId) {
        nextFeeds = profileFeeds.map((f) =>
          f.id === editingId
            ? { ...f, label: cleanLabel, url: cleanUrl, category, color, portal: selectedPortal }
            : f
        );
      } else {
        const newFeed: ProfileCalendarFeed = {
          id: `feed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: cleanLabel,
          url: cleanUrl,
          category,
          color,
          portal: selectedPortal,
        };
        nextFeeds = [...profileFeeds, newFeed];
      }
      setProfileFeeds(nextFeeds);
      onUpdateProfileCalendar(selectedPortal, nextFeeds);

      // 2. Falls angemeldet, zusätzlich im Account-Backend speichern & synchronisieren
      if (isAuthenticated) {
        const existingServer = serverFeeds.find((sf) => sf.url === cleanUrl);
        if (existingServer) {
          await api(`/calendar/feeds/${existingServer.id}`, {
            method: 'PUT',
            body: JSON.stringify({ label: cleanLabel, url: cleanUrl, category, color }),
          }).catch(() => {});
        } else {
          await api('/calendar/feeds', {
            method: 'POST',
            body: JSON.stringify({ label: cleanLabel, url: cleanUrl, category, color }),
          }).catch(() => {});
        }
        await loadServerFeeds();
      }

      if (check.outdatedWarning && check.outdatedMessage) {
        setStatusMsg({
          type: 'warn',
          text: `Kalender gespeichert. Hinweis: ${check.outdatedMessage}`,
        });
      } else {
        setStatusMsg({
          type: 'success',
          text: editingId
            ? `Kalender aktualisiert (${check.upcomingCount} bevorstehende Termine).`
            : `Kalender hinzugefügt (${check.upcomingCount} bevorstehende Termine, ${check.examCount} Prüfungen).`,
        });
      }

      setEditingId(null);
      setUrl('');
      setLabel(portalCfg.defaultLabel || 'Schulkalender');
      onChanged();
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Speichern fehlgeschlagen.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfileFeed = async (feed: ProfileCalendarFeed) => {
    if (!confirm(`Kalender „${feed.label}“ entfernen?`)) return;
    const nextFeeds = profileFeeds.filter((f) => f.id !== feed.id);
    setProfileFeeds(nextFeeds);
    onUpdateProfileCalendar(selectedPortal, nextFeeds);

    if (isAuthenticated) {
      const matchingServer = serverFeeds.find((sf) => sf.url === feed.url);
      if (matchingServer) {
        await api(`/calendar/feeds/${matchingServer.id}`, { method: 'DELETE' }).catch(() => {});
        await loadServerFeeds();
      }
    }
    onChanged();
  };

  const handleDeleteServerOnlyFeed = async (sf: IcalFeed) => {
    if (!confirm(`Account-Kalender „${sf.label}“ entfernen?`)) return;
    await api(`/calendar/feeds/${sf.id}`, { method: 'DELETE' }).catch(() => {});
    await loadServerFeeds();
    onChanged();
  };

  // Server-Feeds, die noch nicht in profileFeeds stehen (Abwärtskompatibilität)
  const serverOnlyFeeds = serverFeeds.filter(
    (sf) => !profileFeeds.some((pf) => pf.url === sf.url)
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">Schulportale &amp; Kalender verbinden</span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* 1. Portal-Auswahl */}
          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              1. Womit möchtest du deine Termine synchronisieren?
            </div>
            <div className="portal-grid" role="radiogroup" aria-label="Schulportal auswählen">
              {PORTAL_OPTIONS.map((opt) => {
                const active = selectedPortal === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`portal-tile ${active ? 'active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="calendar_portal"
                      checked={active}
                      onChange={() => handlePortalChange(opt.id)}
                    />
                    <div>
                      <div className="portal-tile-title">{opt.name}</div>
                      <div className="portal-tile-sub">{opt.subtitle}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 2. Kontextbezogene 2-Schritte-Anleitung */}
          <div className="portal-guide-box">
            <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>
              Anleitung: {portalCfg.name}
            </div>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <li>{portalCfg.steps[0]}</li>
              <li>{portalCfg.steps[1]}</li>
            </ol>
            {portalCfg.requiresUrl && (
              <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-muted)' }}>
                Hinweis: Der Abruf erfolgt über den eigenen Server-Proxy (CORS-sicher, 12 Min. Cache). Mehrere Kalender-URLs (z. B. Schulaufgabenplan + Allgemeiner Schulkalender) werden automatisch zusammengeführt und dedupliziert.
              </div>
            )}
          </div>

          {statusMsg && (
            <div
              className={`alert ${
                statusMsg.type === 'success'
                  ? 'alert-success'
                  : statusMsg.type === 'warn'
                  ? 'alert-warn'
                  : 'alert-error'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* 3. URL-Eingabeformular (wenn Portal-Anbindung gewählt) */}
          {portalCfg.requiresUrl && (
            <form onSubmit={handleSave} style={{ border: '1px solid var(--border)', borderRadius: 2, padding: 12 }}>
              <div className="form-label" style={{ marginBottom: 8 }}>
                {editingId ? 'Kalender-URL bearbeiten' : 'Kalender-URL hinzufügen'}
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
                    placeholder={portalCfg.defaultLabel}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Kategorie &amp; Farbe</label>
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
                    placeholder={portalCfg.placeholder}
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
                      setLabel(portalCfg.defaultLabel);
                    }}
                  >
                    Abbrechen
                  </button>
                )}
                <button type="button" onClick={handleTest} disabled={testing || !url.trim()}>
                  <RefreshCw size={13} className={testing ? 'spin' : ''} />
                  {testing ? 'Prüfe...' : 'URL prüfen'}
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Speichere...' : editingId ? 'Aktualisieren' : 'Hinzufügen & Synchronisieren'}
                </button>
              </div>
            </form>
          )}

          {/* 4. Hinterlegte Kalender (Profil + Account) */}
          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Hinterlegte Kalender ({profileFeeds.length + serverOnlyFeeds.length})
            </div>
            {profileFeeds.length === 0 && serverOnlyFeeds.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 0' }}>
                Aktuell sind keine externen Kalender-URLs hinterlegt.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {profileFeeds.map((f) => (
                  <div
                    key={f.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      border: '1px solid var(--border)',
                      borderRadius: 2,
                      background: 'var(--surface-alt)',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 12.5 }}>
                        <span style={{ width: 8, height: 8, background: f.color, display: 'inline-block', flexShrink: 0 }} />
                        <span>{f.label}</span>
                        <span className="badge">{f.category}</span>
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 2,
                        }}
                      >
                        {f.url}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => {
                          setEditingId(f.id);
                          setLabel(f.label);
                          setUrl(f.url);
                          setCategory(f.category);
                          setColor(f.color);
                          if (f.portal) setSelectedPortal(f.portal);
                        }}
                      >
                        Bearbeiten
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={() => handleDeleteProfileFeed(f)}
                        title="Entfernen"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}

                {serverOnlyFeeds.map((sf) => (
                  <div
                    key={sf.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      border: '1px solid var(--border)',
                      borderRadius: 2,
                      background: 'var(--surface)',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 12.5 }}>
                        <span style={{ width: 8, height: 8, background: sf.color, display: 'inline-block', flexShrink: 0 }} />
                        <span>{sf.label}</span>
                        <span className="badge">{sf.category}</span>
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 2,
                        }}
                      >
                        {sf.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-sm btn-danger"
                      onClick={() => handleDeleteServerOnlyFeed(sf)}
                      title="Entfernen"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
