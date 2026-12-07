import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { api } from '../lib/api';
import { SCHOOL_TYPES } from '../lib/schoolSystems';
import { GradingScale, SchoolProfile, SchoolTypeId, User } from '../types';

interface Props {
  user: User;
  onCompleted: (user: User, profile: SchoolProfile) => void;
}

export const OAuthSetupModal: React.FC<Props> = ({ user, onCompleted }) => {
  const [name, setName] = useState(user.name || '');
  const [schoolType, setSchoolType] = useState<SchoolTypeId>('realschule');
  const [gradingScale, setGradingScale] = useState<GradingScale>('1-6');
  const [schoolClass, setSchoolClass] = useState(user.school_class || '');
  const [schoolYear, setSchoolYear] = useState(user.school_year || '2026/2027');
  const [branch, setBranch] = useState('I');
  const [branch3b, setBranch3b] = useState<'We' | 'EG' | 'Ku' | 'Soz'>('We');
  const [religion, setReligion] = useState<'K' | 'Ev' | 'Eth'>('K');
  const [sport, setSport] = useState<'Sm' | 'Sw'>('Sm');
  const [saving, setSaving] = useState(false);

  const selectedCfg = SCHOOL_TYPES[schoolType];

  const handleTypeChange = (next: SchoolTypeId) => {
    setSchoolType(next);
    const cfg = SCHOOL_TYPES[next];
    setGradingScale(cfg.defaultScale);
    setBranch(next === 'realschule' ? 'I' : cfg.branches[0] || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const effectiveScale: GradingScale = selectedCfg.allowScaleChoice
        ? gradingScale
        : selectedCfg.defaultScale;

      const res = await api<{ user: User }>('/auth/complete-setup', {
        method: 'POST',
        body: JSON.stringify({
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

      const newProf: SchoolProfile = {
        id: `prof-${schoolType}-${Date.now()}`,
        label: `${selectedCfg.shortName}${branch ? ` (${branch})` : ''}`,
        schoolType,
        gradingScale: effectiveScale,
        branch,
        examMode: false,
      };
      onCompleted(res.user, newProf);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-header" style={{ background: 'var(--primary)', color: '#fff' }}>
          <span className="panel-title" style={{ color: '#fff' }}>
            <GraduationCap size={16} /> Einrichtung abschließen — Schulart & Fächer wählen
          </span>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              E-Mail & Passwort wurden über deinen Login übersprungen. Wähle jetzt kurz deine bayerische Schulart, Klasse, Zweig, Religion/Ethik und Sport, damit wir direkt die passenden Standardfächer für dich anlegen:
            </div>

            <div className="form-field">
              <label className="form-label">Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="form-field">
              <label className="form-label">Bayerische Schulart</label>
              <select
                value={schoolType}
                onChange={(e) => handleTypeChange(e.target.value as SchoolTypeId)}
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
                <select value={religion} onChange={(e) => setReligion(e.target.value as 'K' | 'Ev' | 'Eth')}>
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
          </div>

          <div className="modal-footer">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Lege Fächer an...' : 'Speichern & Fächer anlegen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
