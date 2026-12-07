import React, { useState } from 'react';
import { Cookie } from 'lucide-react';
import { LegalModal } from './LegalModal';

const COOKIE_ACK_KEY = 'notenmanager_cookie_ack_v1';

export const CookieBanner: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => !localStorage.getItem(COOKIE_ACK_KEY));
  const [showPrivacy, setShowPrivacy] = useState(false);

  if (!visible) return null;

  const accept = () => {
    localStorage.setItem(COOKIE_ACK_KEY, '1');
    setVisible(false);
  };

  return (
    <>
      <div className="cookie-banner" role="region" aria-label="Cookie-Hinweis">
        <div className="cookie-banner-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Cookie size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} aria-hidden="true" />
            <span style={{ fontSize: 12.5 }}>
              <strong>Datenschutz & Cookies:</strong> Wir verwenden ausschließlich ein technisch notwendiges Session-Cookie für deinen Login — <strong>kein Tracking, keine Werbung</strong>.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button type="button" className="btn-sm" onClick={() => setShowPrivacy(true)}>
              Datenschutz
            </button>
            <button type="button" className="btn-sm btn-primary" onClick={accept}>
              Verstanden
            </button>
          </div>
        </div>
      </div>
      {showPrivacy && <LegalModal tab="datenschutz" onClose={() => setShowPrivacy(false)} />}
    </>
  );
};
