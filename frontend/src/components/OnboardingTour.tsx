import React, { useEffect, useState } from 'react';
import { RefreshCw, Trash2, X } from 'lucide-react';
import { SchoolTypeConfig } from '../lib/schoolSystems';
import { fetchIcalViaProxy, getPortalOption, PORTAL_OPTIONS } from '../lib/portals';
import { GradingScale, PortalId, ProfileCalendarFeed, SchoolProfile } from '../types';

interface TourStep {
  target: string;
  title: string;
  body: string;
}

interface Props {
  open: boolean;
  scale: GradingScale;
  schoolCfg: SchoolTypeConfig;
  activeProfile: SchoolProfile;
  initialPhase?: 'portal' | 'tour';
  onUpdateProfileCalendar: (portal: PortalId, feeds: ProfileCalendarFeed[]) => void;
  onClose: () => void;
}

export const OnboardingTour: React.FC<Props> = ({
  open,
  scale,
  schoolCfg,
  activeProfile,
  initialPhase = 'portal',
  onUpdateProfileCalendar,
  onClose,
}) => {
  const [phase, setPhase] = useState<'portal' | 'tour'>(initialPhase);
  const [selectedPortal, setSelectedPortal] = useState<PortalId>(
    activeProfile.calendarPortal || 'schulmanager'
  );
  const [feeds, setFeeds] = useState<ProfileCalendarFeed[]>(activeProfile.calendarFeeds || []);
  const [feedLabel, setFeedLabel] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warn' | 'error'; text: string } | null>(
    null
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const isPoints = scale === '0-15';
  const portalCfg = getPortalOption(selectedPortal);

  const steps: TourStep[] = [
    {
      target: '[data-tour="topbar"]',
      title: 'Willkommen im Bayerischen Notenmanager',
      body: `Du nutzt aktuell das Profil "${schoolCfg.name}" (${isPoints ? '0–15 Punkte' : 'Noten 1–6'}). Oben in der Leiste wechselst du jederzeit zwischen 1. HJ, 2. HJ, Gesamtjahr oder deiner Schulart.`,
    },
    {
      target: '[data-tour="status-card"]',
      title: `Notenstand & ${schoolCfg.regulation}-Check`,
      body: isPoints
        ? `Hier siehst du deinen aktuellen Punkteschnitt, die automatische Abiturnoten-Prognose (1,0–4,0) und sofortige Warnungen bei Unterpunktungen (< 5 Punkte).`
        : `Hier siehst du deinen Gesamtschnitt und die automatische ${schoolCfg.regulation}-Versetzungsprüfung (Warnung bei Note 5 oder 6 in Vorrückungsfächern).`,
    },
    {
      target: '[data-tour="subject-table"]',
      title: `${schoolCfg.bigLabel} vs. ${schoolCfg.smallLabel}`,
      body: isPoints
        ? `Große und kleine Leistungsnachweise werden sauber getrennt angezeigt. Knapp an der Punkteschwelle? Das "KIPPT"-Badge weist dich rechtzeitig darauf hin.`
        : `Große Leistungsnachweise (Schulaufgaben 2×) und kleine Leistungsnachweise (1×) sind getrennt sichtbar. Bei knappen Schnitten (x,45–x,55) erscheint automatisch das "KIPPT"-Badge. Ein Klick auf den Fachnamen zeigt dir den genauen Rechenweg!`,
    },
    {
      target: '[data-tour="quick-add"]',
      title: 'Schnell-Eingabe ("+" Quick-Add)',
      body: `Klicke in einer beliebigen Fachzeile auf "+", um direkt darunter eine kompakte Eingabeleiste zu öffnen. ${isPoints ? 'Punkte (0–15)' : 'Note (1–6)'}, Art und Gewicht wählen — Enter speichert sofort!`,
    },
    {
      target: '[data-tour="sim-toggle"]',
      title: 'Was-wäre-wenn Simulation & Rechner',
      body: `Aktiviere "Simulation", um unverbindliche Test-Noten (gestrichelte Badges) einzutragen und den Einfluss auf Schnitt & Bestehen risikofrei vor der nächsten Prüfung zu testen.`,
    },
    {
      target: '[data-tour="import-backup"]',
      title: 'Import-Center, Rechner & Scans',
      body: `Im Import-Center holst du Noten per CSV, Screenshot, Text oder Schulkalender (WebUntis, Schulmanager, Eltern-Portal, bycs) in Sekunden herein.`,
    },
  ];

  useEffect(() => {
    if (!open) return;
    setPhase(initialPhase);
    setStepIdx(0);
    setSelectedPortal(activeProfile.calendarPortal || 'schulmanager');
    setFeeds(activeProfile.calendarFeeds || []);
    setFeedUrl('');
    setFeedLabel('');
    setFeedback(null);
  }, [open, activeProfile.id, initialPhase]);

  useEffect(() => {
    if (!open || phase !== 'tour') return;
    const measure = () => {
      const el = document.querySelector(steps[stepIdx].target);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect(r);
      } else {
        setRect(null);
      }
    };
    const scrollAndMeasure = () => {
      const el = document.querySelector(steps[stepIdx].target);
      if (el) {
        el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'center', inline: 'center' });
      }
      requestAnimationFrame(() => {
        measure();
        setTimeout(measure, 220);
      });
    };
    const timer = setTimeout(scrollAndMeasure, 60);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, phase, stepIdx]);

  if (!open) return null;

  const finish = () => {
    onUpdateProfileCalendar(selectedPortal, feeds);
    localStorage.setItem('notenmanager_tour_done', '1');
    onClose();
  };

  const handleAddFeed = async () => {
    const cleanUrl = feedUrl.trim();
    if (!cleanUrl) return;
    setChecking(true);
    setFeedback(null);
    try {
      const res = await fetchIcalViaProxy(cleanUrl, 'Gesamt', true);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Kalender-URL konnte nicht geladen werden.' });
        return;
      }
      const next: ProfileCalendarFeed = {
        id: `feed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: feedLabel.trim() || portalCfg.defaultLabel || 'Schulkalender',
        url: cleanUrl,
        category: 'Gesamt',
        color: '#005a9e',
        portal: selectedPortal,
      };
      const updatedFeeds = [...feeds, next];
      setFeeds(updatedFeeds);
      onUpdateProfileCalendar(selectedPortal, updatedFeeds);
      setFeedUrl('');
      setFeedLabel('');

      if (res.outdatedWarning && res.outdatedMessage) {
        setFeedback({ type: 'warn', text: `Kalender hinzugefügt. Hinweis: ${res.outdatedMessage}` });
      } else {
        setFeedback({
          type: 'success',
          text: `Kalender hinzugefügt: ${res.upcomingCount} bevorstehende Termine (${res.examCount} Prüfungen erkannt).`,
        });
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Abruf fehlgeschlagen.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleRemoveFeed = (id: string) => {
    const updated = feeds.filter((f) => f.id !== id);
    setFeeds(updated);
    onUpdateProfileCalendar(selectedPortal, updated);
  };

  if (phase === 'portal') {
    return (
      <div className="modal-backdrop" onClick={finish}>
        <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <span className="panel-title">Einrichtung: Termine &amp; Schulportal verbinden</span>
            <button type="button" className="btn-sm" onClick={finish} aria-label="Schließen">
              <X size={14} />
            </button>
          </div>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Wähle aus, woher der Bayerische Notenmanager deine Schulaufgaben und Termine beziehen soll. Du kannst die Auswahl jederzeit unter <strong>Kalender &amp; Daten-Import</strong> ändern oder mehrere Kalender-URLs kombinieren.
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
                      name="onboarding_portal"
                      checked={active}
                      onChange={() => {
                        setSelectedPortal(opt.id);
                        setFeedback(null);
                      }}
                    />
                    <div>
                      <div className="portal-tile-title">{opt.name}</div>
                      <div className="portal-tile-sub">{opt.subtitle}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="portal-guide-box">
              <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 5 }}>
                {portalCfg.name} — Kurzanleitung
              </div>
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <li>{portalCfg.steps[0]}</li>
                <li>{portalCfg.steps[1]}</li>
              </ol>
            </div>

            {portalCfg.requiresUrl && (
              <div style={{ border: '1px solid var(--border)', borderRadius: 2, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Bezeichnung (optional)</label>
                    <input
                      value={feedLabel}
                      onChange={(e) => setFeedLabel(e.target.value)}
                      placeholder={portalCfg.defaultLabel}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">iCal-URL (.ics / webcal://)</label>
                    <input
                      className="mono"
                      value={feedUrl}
                      onChange={(e) => setFeedUrl(e.target.value)}
                      placeholder={portalCfg.placeholder}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-sm btn-primary"
                    disabled={checking || !feedUrl.trim()}
                    onClick={handleAddFeed}
                  >
                    <RefreshCw size={12} className={checking ? 'spin' : ''} />
                    {checking ? 'Prüfe Feed...' : 'URL prüfen & hinzufügen'}
                  </button>
                </div>

                {feedback && (
                  <div
                    className={`alert ${
                      feedback.type === 'success'
                        ? 'alert-success'
                        : feedback.type === 'warn'
                        ? 'alert-warn'
                        : 'alert-error'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                {feeds.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
                    <div className="form-label">Hinterlegte Kalender ({feeds.length})</div>
                    {feeds.map((f) => (
                      <div
                        key={f.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '6px 8px',
                          border: '1px solid var(--border)',
                          borderRadius: 2,
                          background: 'var(--surface-alt)',
                          fontSize: 12,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{f.label}</strong>
                          <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.url}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn-sm btn-danger"
                          onClick={() => handleRemoveFeed(f.id)}
                          aria-label="Kalender entfernen"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <button type="button" onClick={finish}>
                Direkt zur Übersicht
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  onUpdateProfileCalendar(selectedPortal, feeds);
                  setPhase('tour');
                }}
              >
                Speichern &amp; Kurze Tour starten
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const current = steps[stepIdx];

  // Position the info card smartly below or above the spotlight
  let cardTop = window.innerHeight / 2 - 90;
  let cardLeft = Math.max(12, window.innerWidth / 2 - 170);
  if (rect) {
    const spaceBelow = window.innerHeight - rect.bottom;
    cardTop = spaceBelow > 210 ? rect.bottom + 14 : Math.max(12, rect.top - 195);
    cardLeft = Math.min(Math.max(12, rect.left), window.innerWidth - 356);
  }

  return (
    <>
      {!rect && <div className="tour-backdrop" onClick={finish} />}
      {rect && (
        <div
          className="tour-spotlight"
          style={{
            top: Math.max(4, rect.top - 4),
            left: Math.max(4, rect.left - 4),
            width: rect.width + 8,
            height: rect.height + 8,
          }}
        />
      )}
      <div className="tour-card" style={{ top: cardTop, left: cardLeft }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="badge badge-primary num">
            Schritt {stepIdx + 1} von {steps.length}
          </span>
          <button
            type="button"
            className="btn-sm"
            style={{ border: 'none', color: 'var(--text-muted)', padding: '2px 4px' }}
            onClick={finish}
          >
            Überspringen
          </button>
        </div>
        <strong style={{ fontSize: 14 }}>{current.title}</strong>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          {current.body}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
          <button
            type="button"
            className="btn-sm"
            onClick={() => (stepIdx === 0 ? setPhase('portal') : setStepIdx((i) => Math.max(0, i - 1)))}
          >
            Zurück
          </button>
          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              className="btn-sm btn-primary"
              onClick={() => setStepIdx((i) => i + 1)}
            >
              Weiter
            </button>
          ) : (
            <button type="button" className="btn-sm btn-primary" onClick={finish}>
              Fertig
            </button>
          )}
        </div>
      </div>
    </>
  );
};
