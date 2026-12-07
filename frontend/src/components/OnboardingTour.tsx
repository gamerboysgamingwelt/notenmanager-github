import React, { useEffect, useState } from 'react';
import { SchoolTypeConfig } from '../lib/schoolSystems';
import { GradingScale } from '../types';

interface TourStep {
  target: string;
  title: string;
  body: string;
}

interface Props {
  open: boolean;
  scale: GradingScale;
  schoolCfg: SchoolTypeConfig;
  onClose: () => void;
}

export const OnboardingTour: React.FC<Props> = ({ open, scale, schoolCfg, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const isPoints = scale === '0-15';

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
        : `Große Leistungsnachweise (Schulaufgaben 2×) und kleine Leistungsnachweise (1×) sind getrennt sichtbar. Bei knappen Schnitten (x,45–x,55) erscheint automatisch das "KIPPT"-Badge.`,
    },
    {
      target: '[data-tour="quick-add"]',
      title: 'Schnell-Eingabe ("+" Quick-Add)',
      body: `Klicke in einer beliebigen Fachzeile auf "+", um direkt darunter eine kompakte Eingabeleiste zu öffnen. ${isPoints ? 'Punkte (0–15)' : 'Note (1–6)'}, Art und Gewicht wählen — Enter speichert sofort!`,
    },
    {
      target: '[data-tour="sim-toggle"]',
      title: 'Simulations-Modus & Wunsch-Rechner',
      body: `Aktiviere "Simulation", um unverbindliche Test-Noten (gestrichelte Badges) einzutragen und den Einfluss auf Schnitt & Bestehen risikofrei vor der nächsten Prüfung zu testen.`,
    },
    {
      target: '[data-tour="import-backup"]',
      title: 'Text-Import, Backup & PDF-Druck',
      body: `Füge Notenzeilen per Copy-Paste über "Text-Import" ein, sichere deinen kompletten Stand als JSON-Backup oder drucke eine saubere Übersicht als PDF.`,
    },
  ];

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, stepIdx]);

  if (!open) return null;

  const current = steps[stepIdx];
  const finish = () => {
    localStorage.setItem('notenmanager_tour_done', '1');
    onClose();
  };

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
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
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
