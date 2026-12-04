import React, { useState } from 'react';
import { api } from '../lib/api';
import { User } from '../types';

interface Props {
  onAuth: (user: User) => void;
}

export const AuthView: React.FC<Props> = ({ onAuth }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [schoolClass, setSchoolClass] = useState('');
  const [schoolYear, setSchoolYear] = useState('2026/2027');
  const [branch, setBranch] = useState<'I' | 'II' | 'IIIa' | 'IIIb'>('I');
  const [branch3b, setBranch3b] = useState<'We' | 'EG' | 'Ku' | 'Soz'>('We');
  const [religion, setReligion] = useState<'K' | 'Ev' | 'Eth'>('K');
  const [sport, setSport] = useState<'Sm' | 'Sw'>('Sm');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
        const res = await api<{ user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            name,
            school_class: schoolClass,
            school_year: schoolYear,
            branch,
            branch3b,
            religion,
            sport,
          }),
        });
        onAuth(res.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="panel-header">
          <div className="brand">
            <span>REALSCHUL-NOTENMANAGER</span>
            <span className="brand-tag mono">BY</span>
          </div>
        </div>
        <div className="panel-body">
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            <button
              type="button"
              className={mode === 'login' ? 'btn-primary' : ''}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Anmelden
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'btn-primary' : ''}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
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
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Klasse</label>
                    <input
                      value={schoolClass}
                      onChange={(e) => setSchoolClass(e.target.value)}
                      placeholder="z. B. 9a"
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Schuljahr</label>
                    <input
                      className="mono"
                      value={schoolYear}
                      onChange={(e) => setSchoolYear(e.target.value)}
                      placeholder="2026/2027"
                    />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Zweig (WPFG)</label>
                    <select
                      value={branch}
                      onChange={(e) => setBranch(e.target.value as 'I' | 'II' | 'IIIa' | 'IIIb')}
                    >
                      <option value="I">Zweig I (Ph / We)</option>
                      <option value="II">Zweig II (BwR / WR)</option>
                      <option value="IIIa">Zweig IIIa (Französisch)</option>
                      <option value="IIIb">Zweig IIIb (We / EG / Ku / Soz)</option>
                    </select>
                  </div>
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
                    <select
                      value={sport}
                      onChange={(e) => setSport(e.target.value as 'Sm' | 'Sw')}
                    >
                      <option value="Sm">Sm – Sport (männlich)</option>
                      <option value="Sw">Sw – Sport (weiblich)</option>
                    </select>
                  </div>
                  {branch === 'IIIb' && (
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

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading ? 'Bitte warten...' : mode === 'login' ? 'Einloggen' : 'Account erstellen'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
