import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { GRADE_TYPES } from '../lib/grades';
import { Grade, GradeType, GradingScale, Subject } from '../types';

interface Props {
  subjects: Subject[];
  grade: Grade | null;
  scale?: GradingScale;
  defaultSubjectId?: number;
  defaultDate?: string;
  defaultNote?: string;
  defaultType?: GradeType;
  defaultSemester?: '1' | '2';
  calendarEventUid?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export const GradeModal: React.FC<Props> = ({
  subjects,
  grade,
  scale = '1-6',
  defaultSubjectId,
  defaultDate,
  defaultNote,
  defaultType,
  defaultSemester = '1',
  calendarEventUid,
  onClose,
  onSaved,
}) => {
  const isPoints = scale === '0-15';
  const initialType: GradeType = grade?.type || defaultType || 'Schulaufgabe';
  const initialWeight =
    grade?.weight ?? (GRADE_TYPES.find((t) => t.type === initialType)?.defaultWeight || 1);

  const [subjectId, setSubjectId] = useState<number>(
    grade?.subject_id || defaultSubjectId || subjects[0]?.id || 0
  );
  const [value, setValue] = useState<string>(grade ? String(grade.value) : isPoints ? '10' : '2');
  const [tendency, setTendency] = useState<'' | '+' | '-'>(grade?.tendency || '');
  const [semester, setSemester] = useState<'1' | '2'>(grade?.semester || defaultSemester);
  const isKnownType = GRADE_TYPES.some((t) => t.type === initialType);
  const [type, setType] = useState<string>(isKnownType ? initialType : '__custom__');
  const [customType, setCustomType] = useState<string>(isKnownType ? '' : initialType);
  const [weight, setWeight] = useState<string>(String(initialWeight));
  const [date, setDate] = useState<string>(
    grade?.date || defaultDate || new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState<string>(grade?.note || defaultNote || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleTypeChange = (nextType: GradeType) => {
    setType(nextType);
    const def = GRADE_TYPES.find((t) => t.type === nextType);
    if (def) setWeight(String(def.defaultWeight));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numVal = Number(value.replace(',', '.'));
    const numWeight = Number(weight.replace(',', '.'));

    const minVal = isPoints ? 0 : 1;
    const maxVal = isPoints ? 15 : 6;
    if (Number.isNaN(numVal) || numVal < minVal || numVal > maxVal) {
      setError(`Wert muss zwischen ${minVal} und ${maxVal} liegen.`);
      return;
    }
    if (Number.isNaN(numWeight) || numWeight <= 0) {
      setError('Gewichtung muss größer als 0 sein.');
      return;
    }

    const finalType = type === '__custom__' ? customType.trim() : type;
    if (!finalType) {
      setError('Bitte gib eine Art für den Leistungsnachweis an.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subject_id: subjectId,
        value: numVal,
        weight: numWeight,
        type: finalType,
        date,
        note,
        semester,
        tendency: isPoints ? '' : tendency,
        calendar_event_uid: grade?.calendar_event_uid ?? calendarEventUid ?? null,
      };
      if (grade) {
        await api(`/grades/${grade.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await api('/grades', { method: 'POST', body: JSON.stringify(payload) });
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
    if (!grade) return;
    if (!confirm('Diese Note wirklich löschen?')) return;
    setSaving(true);
    try {
      await api(`/grades/${grade.id}`, { method: 'DELETE' });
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
          <span className="panel-title">{grade ? 'Note bearbeiten' : 'Neue Note eintragen'}</span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label">Fach</label>
                <select value={subjectId} onChange={(e) => setSubjectId(Number(e.target.value))}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.short_name}] {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">{isPoints ? 'Notenpunkte (0–15)' : 'Note (1–6) & Tendenz'}</label>
                {isPoints ? (
                  <input
                    className="num"
                    type="number"
                    min={0}
                    max={15}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                ) : (
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        type="button"
                        key={n}
                        className={`num ${value === String(n) ? 'btn-primary' : ''}`}
                        style={{ flex: 1, padding: '6px 0' }}
                        onClick={() => setValue(String(n))}
                      >
                        {n}
                      </button>
                    ))}
                    <select
                      value={tendency}
                      onChange={(e) => setTendency(e.target.value as '' | '+' | '-')}
                      style={{ width: 52, padding: '4px' }}
                      title="Tendenz (+ / -)"
                    >
                      <option value="">±</option>
                      <option value="+">+</option>
                      <option value="-">−</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-field">
                <label className="form-label">Datum & Halbjahr</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input
                    type="date"
                    className="num"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <select value={semester} onChange={(e) => setSemester(e.target.value as '1' | '2')}>
                    <option value="1">1. HJ</option>
                    <option value="2">2. HJ</option>
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Leistungsnachweis / Test-Art</label>
                <select value={type} onChange={(e) => handleTypeChange(e.target.value)}>
                  {GRADE_TYPES.map((t) => (
                    <option key={t.type} value={t.type}>
                      {t.type}
                    </option>
                  ))}
                  <option value="__custom__">Eigene Art eingeben...</option>
                </select>
                {type === '__custom__' && (
                  <input
                    required
                    maxLength={60}
                    style={{ marginTop: 4 }}
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    placeholder="z. B. Gruppenarbeit, Laborbericht, ..."
                  />
                )}
              </div>

              <div className="form-field">
                <label className="form-label">Gewichtung</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input
                    className="mono"
                    type="text"
                    inputMode="decimal"
                    required
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="z. B. 1 oder 2"
                    style={{ width: '100%', minWidth: 60 }}
                  />
                  {['0.5', '1', '1.5', '2'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      className={`btn-sm num ${weight.replace(',', '.') === w ? 'btn-primary' : ''}`}
                      onClick={() => setWeight(w.replace('.', ','))}
                    >
                      {w.replace('.', ',')}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field full">
                <label className="form-label">Bemerkung / Thema (optional)</label>
                <input
                  maxLength={250}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="z. B. 2. Schulaufgabe Quadratische Funktionen"
                />
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ justifyContent: grade ? 'space-between' : 'flex-end' }}>
            {grade && (
              <button type="button" className="btn-danger" onClick={handleDelete} disabled={saving}>
                Note löschen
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
