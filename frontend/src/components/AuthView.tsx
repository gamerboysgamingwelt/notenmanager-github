import React, { useState } from 'react';
import { api } from '../lib/api';
import { loadProfiles, saveProfiles, SCHOOL_TYPES } from '../lib/schoolSystems';
import { GradingScale, SchoolProfile, SchoolTypeId, User } from '../types';

interface Props {
  onAuth: (user: User) => void;
  onLocalGuest?: () => void;
}

export const AuthView: React.FC<Props> = ({ onAuth, onLocalGuest }) => {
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
    try {
      if (mode === 'login') {
        const res = await api<{ user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuth(res.user);
      } else {
        const effectiveScale: GradingScale = selectedCfg.allowScaleChoice
          ? gradingScale
          : selectedCfg.defaultScale;

        const res = await api<{ user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            name,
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

  const startFeatures = [
    {
      img: '/assets/feature-grades.jpg',
      alt: 'Notenübersicht & Vorrückung',
      title: 'Noten & Vorrückung',
      desc: 'Automatische Gewichtung, Schnitt & Vorrückungs-Check für alle bayerischen Schularten.',
    },
    {
      img: '/assets/feature-simulator.jpg',
      alt: 'Noten-Simulator & Prüfungsrechner',
      title: 'Simulator & Zielrechner',
      desc: 'Teste „Was-wäre-wenn“-Noten und berechne genau, was du für deine Wunschnote brauchst.',
    },
    {
      img: '/assets/feature-calendar.jpg',
      alt: 'Kalender & Stundenplan',
      title: 'Kalender & Stundenplan',
      desc: 'Schulaufgaben, Exen und Aufgaben im Blick — inklusive Erinnerungen & Ferienkalender.',
    },
    {
      img: '/assets/feature-scanner.jpg',
      alt: 'Zeugnis-Scanner & Smart Import',
      title: 'Zeugnis-Scanner (OCR)',
      desc: 'Scanne Notenblätter oder importiere Fächer blitzschnell per PDF, Foto oder Text.',
    },
  ];

  return (
    <div className="auth-wrapper">
      <header className="topbar">
        <div className="brand">
          <span
            style={{
              width: 30,
              height: 30,
              background: '#fff',
              borderRadius: 3,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <img src="/logo.png" alt="Bayerischer Notenmanager" style={{ width: 26, height: 26, objectFit: 'cover' }} />
          </span>
          <span>Bayerischer Notenmanager</span>
        </div>
        <div className="topbar-actions">
          <a href="/" className="topbar-btn" style={{ textDecoration: 'none' }}>
            Zur Startseite
          </a>
          {onLocalGuest && (
            <button type="button" className="btn-accent" style={{ padding: '5px 12px', fontSize: 12.5 }} onClick={() => onLocalGuest()}>
              Ohne Konto starten
            </button>
          )}
        </div>
      </header>
      <div className="app-subbar">
        <span>
          <strong>Anmeldung &amp; Einrichtung</strong> — Kostenlos, DSGVO-konform und ohne Werbung.
        </span>
        <span>Realschule · Gymnasium · FOS/BOS · Mittelschule</span>
      </div>

      <div className="auth-wrapper-inner">
        <div className="auth-layout">
        <section className="auth-hero" aria-label="Funktionen des Bayern Notenmanagers">
          <div className="auth-hero-card">
            <div className="auth-hero-banner">
              <img src="/assets/hero-mascot.jpg" alt="Bayerischer Notenmanager Maskottchen am Schreibtisch" />
            </div>
            <div className="auth-hero-body">
              <div className="auth-hero-badge">Für Realschule, Gymnasium, FOS/BOS &amp; mehr</div>
              <h1 className="auth-hero-title">Deine Noten in Bayern — klar, stressfrei &amp; immer im Blick</h1>
              <p className="auth-hero-subtitle">
                Verwalte Fächer, Schulaufgaben, Vorrückungsregeln und Prüfungen an einem Ort.
                100 % kostenlos, DSGVO-konform und ohne Werbung.
              </p>
            </div>
          </div>

          <div className="auth-feature-grid">
            {startFeatures.map((f) => (
              <div key={f.title} className="auth-feature-card">
                <img src={f.img} alt={f.alt} className="auth-feature-img" loading="lazy" />
                <div>
                  <div className="auth-feature-title">{f.title}</div>
                  <div className="auth-feature-desc">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="auth-card">
          <div className="panel-header" style={{ background: 'var(--primary)', color: '#fff' }}>
            <div className="brand">
              <img
                src="/logo.png"
                alt="Bayern Notenmanager"
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', background: '#fff' }}
              />
            <span>Bayern Notenmanager</span>
          </div>
        </div>
        <div className="bavaria-strip" aria-hidden="true" />
        <div className="panel-body">
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            <button
              type="button"
              className={mode === 'login' ? 'btn-primary' : ''}
              style={{ flex: 1 }}
              onClick={() => switchMode('login')}
            >
              Anmelden
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'btn-primary' : ''}
              style={{ flex: 1 }}
              onClick={() => switchMode('register')}
            >
              Registrieren
            </button>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                        <option value="EG">EG – Ernährung & Gesundheit</option>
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
              <label className="form-label">E-Mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@beispiel.de"
              />
            </div>

            <div className="form-field">
              <label className="form-label">Passwort</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mindestens 6 Zeichen"
              />
            </div>

            {mode === 'register' && (
              <label className="checkbox-row" style={{ marginTop: 4, fontSize: 12, color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  required
                  checked={dsgvoAccepted}
                  onChange={(e) => setDsgvoAccepted(e.target.checked)}
                />
                <span>Ich stimme der DSGVO-konformen Speicherung meiner Account- & Notendaten (ohne Tracking/Werbung) zu.</span>
              </label>
            )}

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading ? 'Bitte warten...' : mode === 'login' ? 'Einloggen' : 'Account & Fächer erstellen'}
            </button>
          </form>

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', textTransform: 'uppercase' }}>
              Oder direkt anmelden mit
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <a
                href="/auth/discord"
                style={{
                  flex: 1,
                  textAlign: 'center',
                  padding: '7px 10px',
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
                  padding: '7px 10px',
                  fontWeight: 600,
                  fontSize: 12.5,
                }}
              >
                Google (Coming soon)
              </button>
            </div>
            {onLocalGuest && (
              <button
                type="button"
                className="btn-sm"
                style={{ marginTop: 6, color: 'var(--text-muted)', fontSize: 12 }}
                onClick={() => onLocalGuest()}
              >
                App unverbindlich testen (Demo-Modus, nichts wird gespeichert)
              </button>
            )}
          </div>
        </div>
          </div>
        </div>
      </div>
    </div>
  );
};
