import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, Users } from 'lucide-react';
import { api } from '../lib/api';
import { loadProfiles, saveProfiles, SCHOOL_TYPES } from '../lib/schoolSystems';
import { GradingScale, SchoolProfile, SchoolTypeId, User } from '../types';

interface Props {
  onAuth: (user: User) => void;
  onLocalGuest?: () => void;
  onOpenParent?: () => void;
  onOpenLanding?: () => void;
}

const SYNC_ERROR_MESSAGES: Record<string, string> = {
  discord_not_configured: 'Discord-Anmeldung ist auf diesem Server aktuell nicht eingerichtet. Bitte melde dich mit E-Mail & Passwort an oder nutze den Demo-Modus.',
  discord_config: 'Discord-Anmeldung abgebrochen oder unvollständig.',
  discord_token: 'Discord-Token konnte nicht abgerufen werden. Bitte erneut versuchen.',
  discord_user: 'Discord-Benutzerdaten konnten nicht geladen werden.',
  discord_failed: 'Discord-Anmeldung fehlgeschlagen. Bitte erneut versuchen.',
  google_not_configured: 'Google-Anmeldung ist auf diesem Server noch nicht eingerichtet.',
  google_config: 'Google-Anmeldung abgebrochen oder unvollständig.',
  google_token: 'Google-Token konnte nicht abgerufen werden.',
  google_user: 'Google-Benutzerdaten konnten nicht geladen werden.',
  google_failed: 'Google-Anmeldung fehlgeschlagen.',
};

export const AuthView: React.FC<Props> = ({
  onAuth,
  onLocalGuest,
  onOpenParent,
  onOpenLanding,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(() =>
    window.location.pathname.toLowerCase().startsWith('/registrieren') ? 'register' : 'login'
  );
  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    const targetPath = next === 'register' ? '/registrieren' : '/login';
    if (window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [schoolClass, setSchoolClass] = useState('');
  const [schoolYear, setSchoolYear] = useState('2026/2027');
  const [schoolType, setSchoolType] = useState<SchoolTypeId>('realschule');
  const [gradingScale, setGradingScale] = useState<GradingScale>('1-6');
  const [branch, setBranch] = useState<string>('I');
  const [branch3b, setBranch3b] = useState<'We' | 'EG' | 'Ku' | 'Soz'>('We');
  const [religion, setReligion] = useState<'K' | 'Ev' | 'Eth'>('K');
  const [sport, setSport] = useState<'Sm' | 'Sw'>('Sm');
  const [dsgvoAccepted, setDsgvoAccepted] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const syncErr = qs.get('sync_error');
    if (syncErr) {
      setError(SYNC_ERROR_MESSAGES[syncErr] || 'Anmeldung über Drittanbieter fehlgeschlagen.');
      qs.delete('sync_error');
      const nextQs = qs.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}`);
    }
  }, []);

  const selectedCfg = SCHOOL_TYPES[schoolType];

  const handleSchoolTypeChange = (next: SchoolTypeId) => {
    setSchoolType(next);
    const cfg = SCHOOL_TYPES[next];
    setGradingScale(cfg.defaultScale);
    setBranch(next === 'realschule' ? 'I' : cfg.branches[0] || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const cleanEmail = email.trim();
    try {
      if (mode === 'login') {
        const res = await api<{ user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        onAuth(res.user);
      } else {
        const effectiveScale: GradingScale = selectedCfg.allowScaleChoice
          ? gradingScale
          : selectedCfg.defaultScale;

        const res = await api<{ user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email: cleanEmail,
            password,
            name: name.trim(),
            school_class: schoolClass,
            school_year: schoolYear,
            school_type: schoolType,
            grading_scale: effectiveScale,
            branch,
            branch3b,
            religion,
            sport,
          }),
        });

        // Automatically activate matching school profile in localStorage
        const { profiles } = loadProfiles();
        const newProf: SchoolProfile = {
          id: `prof-${schoolType}-${Date.now()}`,
          label: `${selectedCfg.shortName}${branch ? ` (${branch})` : ''}`,
          schoolType,
          gradingScale: effectiveScale,
          branch,
          examMode: false,
        };
        saveProfiles([newProf, ...profiles.filter((p) => p.id !== 'realschule-default')], newProf.id);

        onAuth(res.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sm-auth-shell">
      {/* Schulmanager-Style Topbar */}
      <header className="sm-topbar">
        <div className="sm-topbar-left">
          <div className="brand">
            <span className="sm-logo-box">
              <img src="/logo.png" alt="Bayerischer Notenmanager" />
            </span>
            <span>Bayerischer Notenmanager</span>
          </div>
        </div>
        <div className="topbar-actions">
          {onOpenParent && (
            <button type="button" className="topbar-btn" onClick={onOpenParent}>
              <Users size={13} />
              <span>Eltern-Code eingeben</span>
            </button>
          )}
          {onOpenLanding && (
            <button type="button" className="topbar-btn" onClick={onOpenLanding}>
              <ArrowLeft size={13} />
              <span className="hide-mobile">Zur Infoseite</span>
            </button>
          )}
        </div>
      </header>

      {/* Zweite Navy-Leiste wie auf der Hauptseite (#0e3b68) */}
      <div className="sm-subbar" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <span>
          Funktioniert mit <strong>allen bayerischen Schularten</strong> sowie WebUntis, Schulmanager, Eltern-Portal, bycs/mebis &amp; CSV-Importen.
        </span>
      </div>

      {/* Zentrierte Schulmanager-Anmeldekarte */}
      <main className="sm-auth-main">
        <div className={`sm-auth-card${mode === 'register' ? ' register-wide' : ''}`}>
          <div className="sm-auth-head">
            <h1 className="sm-auth-title">
              {mode === 'login' ? 'Schön, dass du da bist!' : 'In einer Minute startklar'}
            </h1>
            <p className="sm-auth-subtitle">
              {mode === 'login'
                ? 'Melde dich an, um deine Noten, anstehenden Prüfungen und Scans direkt weiterzuführen.'
                : 'Wähle deine bayerische Schulart — passende Fächer und Gewichtungen richten wir gleich mit ein.'}
            </p>
          </div>

          <div className="sm-auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`sm-auth-tab${mode === 'login' ? ' active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Anmelden
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`sm-auth-tab${mode === 'register' ? ' active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Konto erstellen
            </button>
          </div>

          <div className="sm-auth-body">
            {error && (
              <div className="alert alert-error" style={{ marginBottom: 14 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {mode === 'register' && (
                <>
                  <div className="form-field">
                    <label className="form-label">Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="z. B. Max Mustermann"
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label">Bayerische Schulart</label>
                    <select
                      value={schoolType}
                      onChange={(e) => handleSchoolTypeChange(e.target.value as SchoolTypeId)}
                    >
                      {Object.values(SCHOOL_TYPES).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.defaultScale === '0-15' ? '0–15 Pkt.' : 'Noten 1–6'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">Klasse / Stufe</label>
                      <input
                        value={schoolClass}
                        onChange={(e) => setSchoolClass(e.target.value)}
                        placeholder={schoolType === 'gymnasium_ober' ? 'z. B. Q12' : 'z. B. 9a'}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Schuljahr</label>
                      <input
                        className="num"
                        value={schoolYear}
                        onChange={(e) => setSchoolYear(e.target.value)}
                        placeholder="2026/2027"
                      />
                    </div>
                  </div>

                  <div className="form-grid">
                    {schoolType === 'realschule' ? (
                      <div className="form-field">
                        <label className="form-label">Zweig (WPFG)</label>
                        <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                          <option value="I">Zweig I (M / Ph / C / IT)</option>
                          <option value="II">Zweig II (BwR / WR)</option>
                          <option value="IIIa">Zweig IIIa (Französisch)</option>
                          <option value="IIIb">Zweig IIIb (We / Ku / EG / Soz)</option>
                        </select>
                      </div>
                    ) : (
                      <div className="form-field">
                        <label className="form-label">Zweig / Fachrichtung</label>
                        <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                          {selectedCfg.branches.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="form-field">
                      <label className="form-label">Religion / Ethik</label>
                      <select
                        value={religion}
                        onChange={(e) => setReligion(e.target.value as 'K' | 'Ev' | 'Eth')}
                      >
                        <option value="K">K – Katholisch</option>
                        <option value="Ev">Ev – Evangelisch</option>
                        <option value="Eth">Eth – Ethik</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">Sport</label>
                      <select value={sport} onChange={(e) => setSport(e.target.value as 'Sm' | 'Sw')}>
                        <option value="Sm">Sm – Sport (männlich)</option>
                        <option value="Sw">Sw – Sport (weiblich)</option>
                      </select>
                    </div>
                    {schoolType === 'realschule' && branch === 'IIIb' && (
                      <div className="form-field">
                        <label className="form-label">Zweig IIIb Profilfach</label>
                        <select
                          value={branch3b}
                          onChange={(e) => setBranch3b(e.target.value as 'We' | 'EG' | 'Ku' | 'Soz')}
                        >
                          <option value="We">We – Werken</option>
                          <option value="EG">EG – Ernährung &amp; Gesundheit</option>
                          <option value="Ku">Ku – Kunst</option>
                          <option value="Soz">Soz – Sozialwesen</option>
                        </select>
                      </div>
                    )}
                    {selectedCfg.allowScaleChoice && (
                      <div className="form-field">
                        <label className="form-label">Notensystem</label>
                        <select
                          value={gradingScale}
                          onChange={(e) => setGradingScale(e.target.value as GradingScale)}
                        >
                          <option value="1-6">Noten 1–6</option>
                          <option value="0-15">0–15 Notenpunkte</option>
                        </select>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="form-field">
                <label className="form-label">E-Mail-Adresse</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@beispiel.de"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Passwort</label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Mindestens 6 Zeichen' : 'Dein Passwort'}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn-sm"
                    onClick={() => setShowPassword((v) => !v)}
                    title={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                    aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                    style={{ padding: '7px 9px', flexShrink: 0 }}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <label className="checkbox-row" style={{ marginTop: 2, fontSize: 12, color: 'var(--text-muted)' }}>
                  <input
                    type="checkbox"
                    required
                    checked={dsgvoAccepted}
                    onChange={(e) => setDsgvoAccepted(e.target.checked)}
                  />
                  <span>
                    Ich stimme der DSGVO-konformen Speicherung meiner Account- &amp; Notendaten (ohne Tracking/Werbung) zu.
                  </span>
                </label>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
                style={{ marginTop: 4, padding: '9px 14px', fontSize: 13.5 }}
              >
                <Lock size={14} />
                <span>{loading ? 'Bitte warten...' : mode === 'login' ? 'Anmelden' : 'Account & Fächer erstellen'}</span>
              </button>
            </form>

            <div className="sm-auth-divider">Oder direkt anmelden mit</div>

            <div style={{ display: 'flex', gap: 8 }}>
              <a
                href="/auth/discord"
                style={{
                  flex: 1,
                  textAlign: 'center',
                  padding: '8px 10px',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-alt)',
                  color: 'var(--text)',
                  fontWeight: 600,
                  fontSize: 12.5,
                }}
              >
                Discord
              </a>
              <button
                type="button"
                disabled
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  fontWeight: 600,
                  fontSize: 12.5,
                }}
              >
                Google (demnächst)
              </button>
            </div>

            {onLocalGuest && (
              <button
                type="button"
                className="btn-sm"
                style={{
                  width: '100%',
                  marginTop: 12,
                  padding: '8px 10px',
                  color: 'var(--primary)',
                  borderColor: 'var(--primary-border)',
                  background: 'var(--primary-soft)',
                  fontWeight: 600,
                }}
                onClick={() => onLocalGuest()}
              >
                Ohne Account im Demo-Modus testen
              </button>
            )}
          </div>
        </div>
      </main>

      <footer className="sm-auth-footer">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ShieldCheck size={14} style={{ color: 'var(--primary)' }} />
          DSGVO-konform · Kostenlos · Kein Tracking · Unabhängiges bayerisches Schülerprojekt
        </span>
      </footer>
    </div>
  );
};
