import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { BAVARIAN_SUBJECT_PRESETS } from '../lib/grades';
import { Subject } from '../types';

interface Props {
  subject: Subject | null;
  onClose: () => void;
  onSaved: () => void;
}

export const SubjectModal: React.FC<Props> = ({ subject, onClose, onSaved }) => {
  const [shortName, setShortName] = useState(subject?.short_name || '');
  const [fullName, setFullName] = useState(subject?.full_name || '');
  const [teacher, setTeacher] = useState(subject?.teacher || '');
  const [isPromo, setIsPromo] = useState(subject ? Boolean(subject.is_promotion_subject) : true);
  const [weightingMode, setWeightingMode] = useState<'2:1' | '1:1'>(
    subject?.weighting_mode || '2:1'
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const applyPreset = (short: string) => {
    const p = BAVARIAN_SUBJECT_PRESETS.find((x) => x.short_name === short);
    if (!p) return;
    setShortName(p.short_name);
    setFullName(p.full_name);
    setIsPromo(p.is_promotion_subject);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        short_name: shortName,
        full_name: fullName,
        teacher,
        is_promotion_subject: isPromo,
        weighting_mode: weightingMode,
      };
      if (subject) {
        await api(`/subjects/${subject.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await api('/subjects', { method: 'POST', body: JSON.stringify(payload) });
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!subject) return;
    if (!confirm(`Fach "${subject.full_name}" und alle zugehörigen Noten wirklich löschen?`)) return;
    setSaving(true);
    try {
      await api(`/subjects/${subject.id}`, { method: 'DELETE' });
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Löschen fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">{subject ? 'Fach bearbeiten' : 'Neues Fach anlegen'}</span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            {!subject && (
              <div className="form-field">
                <label className="form-label">Schnellauswahl (Bayerische Realschule)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {BAVARIAN_SUBJECT_PRESETS.map((p) => (
                    <button
                      type="button"
                      key={p.short_name}
                      className="btn-sm mono"
                      onClick={() => applyPreset(p.short_name)}
                    >
                      {p.short_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Kürzel</label>
                <input
                  required
                  className="mono"
                  maxLength={12}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="z. B. M, D, Ph, PuG"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Lehrkraft (optional)</label>
                <input
                  maxLength={80}
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  placeholder="z. B. Hr. Huber"
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Voller Fachname</label>
                <input
                  required
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="z. B. Mathematik"
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Gewichtungsregel für dieses Fach</label>
                <select
                  value={weightingMode}
                  onChange={(e) => setWeightingMode(e.target.value as '2:1' | '1:1')}
                >
                  <option value="2:1">Hat Schulaufgaben / Klausuren (2:1 Gewichtung)</option>
                  <option value="1:1">Nur kleine Leistungsnachweise (alle 1-fach)</option>
                </select>
              </div>

              <div className="form-field full">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={isPromo}
                    onChange={(e) => setIsPromo(e.target.checked)}
                  />
                  <span>
                    Vorrückungsfach (<span className="mono">X</span>)
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ justifyContent: subject ? 'space-between' : 'flex-end' }}>
            {subject && (
              <button type="button" className="btn-danger" onClick={handleDelete} disabled={saving}>
                Fach löschen
              </button>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={onClose}>
                Abbrechen
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Speichere...' : 'Speichern'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
