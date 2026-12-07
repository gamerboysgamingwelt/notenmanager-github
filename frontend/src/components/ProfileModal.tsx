import React, { useState } from 'react';
import { GraduationCap, Plus, Trash2, X } from 'lucide-react';
import { SCHOOL_TYPES } from '../lib/schoolSystems';
import { GradingScale, SchoolProfile, SchoolTypeId } from '../types';

interface Props {
  profiles: SchoolProfile[];
  activeProfile: SchoolProfile;
  onSelectProfile: (profile: SchoolProfile) => void;
  onSaveProfiles: (profiles: SchoolProfile[], activeId: string) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<Props> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onSaveProfiles,
  onClose,
}) => {
  const [label, setLabel] = useState('');
  const [schoolType, setSchoolType] = useState<SchoolTypeId>('realschule');
  const [gradingScale, setGradingScale] = useState<GradingScale>('1-6');
  const [branch, setBranch] = useState(SCHOOL_TYPES.realschule.branches[0]);

  const handleTypeChange = (next: SchoolTypeId) => {
    setSchoolType(next);
    const cfg = SCHOOL_TYPES[next];
    setGradingScale(cfg.defaultScale);
    setBranch(cfg.branches[0] || '');
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cfg = SCHOOL_TYPES[schoolType];
    const newProfile: SchoolProfile = {
      id: `prof-${Date.now()}`,
      label: label.trim() || `${cfg.shortName}${branch ? ` (${branch})` : ''}`,
      schoolType,
      gradingScale: cfg.allowScaleChoice ? gradingScale : cfg.defaultScale,
      branch,
      examMode: false,
    };
    const nextList = [...profiles, newProfile];
    onSaveProfiles(nextList, newProfile.id);
    onSelectProfile(newProfile);
    setLabel('');
  };

  const handleDelete = (id: string) => {
    if (profiles.length <= 1) return;
    const nextList = profiles.filter((p) => p.id !== id);
    const nextActive = activeProfile.id === id ? nextList[0] : activeProfile;
    onSaveProfiles(nextList, nextActive.id);
    if (activeProfile.id === id) onSelectProfile(nextActive);
  };

  const selectedCfg = SCHOOL_TYPES[schoolType];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <GraduationCap size={15} /> Schulart & Profile (Bayern-weit)
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Gespeicherte Profile ({profiles.length}) — Klick zum Wechseln
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
              {profiles.map((p) => {
                const cfg = SCHOOL_TYPES[p.schoolType];
                const isActive = p.id === activeProfile.id;
                return (
                  <div
                    key={p.id}
                    style={{
                      border: `1px solid ${isActive ? 'var(--primary)' : 'var(--border-strong)'}`,
                      borderLeft: `3px solid ${isActive ? 'var(--primary)' : 'var(--border-strong)'}`,
                      borderRadius: 'var(--radius-sm)',
                      padding: '8px 10px',
                      background: isActive ? 'var(--primary-soft)' : 'var(--surface)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{ cursor: 'pointer', flex: 1 }}
                      onClick={() => {
                        onSaveProfiles(profiles, p.id);
                        onSelectProfile(p);
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{p.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {cfg.shortName} · {p.gradingScale === '0-15' ? '0–15 Punkte' : 'Noten 1–6'} ({cfg.regulation})
                      </div>
                    </div>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        className="btn-sm btn-danger"
                        onClick={() => handleDelete(p.id)}
                        title="Profil entfernen"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAddProfile}
            style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 12, background: 'var(--surface-alt)' }}
          >
            <div className="form-label" style={{ marginBottom: 8 }}>
              Neues Schulart-Profil anlegen
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Bayerische Schulart</label>
                <select
                  value={schoolType}
                  onChange={(e) => handleTypeChange(e.target.value as SchoolTypeId)}
                >
                  {Object.values(SCHOOL_TYPES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.defaultScale === '0-15' ? '0–15 Pkt.' : '1–6'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Zweig / Fachrichtung / Stufe</label>
                <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                  {selectedCfg.branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Profilname (optional)</label>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`z. B. ${selectedCfg.shortName} 2026/27`}
                />
              </div>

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

            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
              {selectedCfg.description}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="submit" className="btn-primary">
                <Plus size={13} /> Profil erstellen & aktivieren
              </button>
            </div>
          </form>
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>
    </div>
  );
};
