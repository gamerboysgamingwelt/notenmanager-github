import React, { useState } from 'react';
import { FileUp, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { GRADE_TYPES } from '../lib/grades';
import { extractTextFromFile, parseZwischenberichtText, ScannedSubjectRow } from '../lib/scanner';
import { GradeType } from '../types';

interface Props {
  onClose: () => void;
  onImported: () => void;
}

export const ScannerModal: React.FC<Props> = ({ onClose, onImported }) => {
  const [progress, setProgress] = useState('');
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<ScannedSubjectRow[]>([]);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProgress('Starte Verarbeitung...');
    try {
      const text = await extractTextFromFile(file, setProgress);
      setRawText(text);
      const parsed = parseZwischenberichtText(text);
      setRows(parsed);
      setProgress(
        parsed.length > 0
          ? `${parsed.length} Fächer erkannt. Bitte unten prüfen und ggf. korrigieren.`
          : 'Keine Fächer automatisch erkannt. Du kannst den Rohtext unten prüfen oder Zeilen manuell ergänzen.'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Fehler beim Auslesen der Datei');
      setProgress('');
    }
  };

  const updateRow = (idx: number, patch: Partial<ScannedSubjectRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const updateGrade = (rowIdx: number, gIdx: number, patch: { value?: number; weight?: number; type?: GradeType }) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === rowIdx
          ? {
              ...r,
              grades: r.grades.map((g, gi) => (gi === gIdx ? { ...g, ...patch } : g)),
            }
          : r
      )
    );
  };

  const addGradeToRow = (rowIdx: number) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === rowIdx
          ? { ...r, grades: [...r.grades, { value: 2, weight: 1, type: 'Stegreifaufgabe (Ex)' }] }
          : r
      )
    );
  };

  const removeGradeFromRow = (rowIdx: number, gIdx: number) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === rowIdx ? { ...r, grades: r.grades.filter((_, gi) => gi !== gIdx) } : r
      )
    );
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleImport = async () => {
    if (!rows.length) return;
    setImporting(true);
    setError('');
    const today = new Date().toISOString().slice(0, 10);
    try {
      await api('/subjects/bulk-import', {
        method: 'POST',
        body: JSON.stringify({
          items: rows.map((r) => ({
            short_name: r.short_name,
            full_name: r.full_name,
            teacher: r.teacher,
            is_promotion_subject: r.is_promotion_subject,
            grades: r.grades.map((g) => ({
              value: g.value,
              weight: g.weight,
              type: g.type,
              date: today,
              note: 'Import aus Zwischenbericht',
            })),
          })),
        }),
      });
      onImported();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Import fehlgeschlagen');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">Zwischenzeugnis-Scanner (PDF & Foto / OCR)</span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ border: '1px dashed var(--border-strong)', padding: 14, background: 'var(--bg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong>Bayerischer &bdquo;Zwischenbericht über den Leistungsstand&ldquo;</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Läuft komplett lokal im Browser (PDF.js + Tesseract.js). Keine Daten werden an Dritte gesendet.
                </div>
              </div>
              <label className="btn-primary" style={{ padding: '7px 12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <FileUp size={14} />
                <span>PDF oder Foto wählen</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFile}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            {progress && <div className="mono" style={{ marginTop: 8, fontSize: 12, color: 'var(--accent)' }}>{progress}</div>}
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {rows.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table className="subject-table" style={{ border: '1px solid var(--border)' }}>
                <thead>
                  <tr>
                    <th>Kürzel</th>
                    <th>Fach</th>
                    <th>Vorr. (X)</th>
                    <th>Lehrkraft</th>
                    <th>Erkannte Noten (Note / Typ / Gew.)</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          className="mono"
                          style={{ width: 60 }}
                          value={r.short_name}
                          onChange={(e) => updateRow(idx, { short_name: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          style={{ width: 150 }}
                          value={r.full_name}
                          onChange={(e) => updateRow(idx, { full_name: e.target.value })}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={r.is_promotion_subject}
                          onChange={(e) => updateRow(idx, { is_promotion_subject: e.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          style={{ width: 110 }}
                          value={r.teacher}
                          onChange={(e) => updateRow(idx, { teacher: e.target.value })}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {r.grades.map((g, gi) => (
                            <div key={gi} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              <input
                                type="number"
                                min={1}
                                max={6}
                                className="mono"
                                style={{ width: 48 }}
                                value={g.value}
                                onChange={(e) => updateGrade(idx, gi, { value: Number(e.target.value) })}
                              />
                              <select
                                value={g.type}
                                onChange={(e) => updateGrade(idx, gi, { type: e.target.value as GradeType })}
                              >
                                {GRADE_TYPES.map((t) => (
                                  <option key={t.type} value={t.type}>
                                    {t.short}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                step="0.5"
                                min={0.5}
                                max={5}
                                className="mono"
                                style={{ width: 52 }}
                                value={g.weight}
                                onChange={(e) => updateGrade(idx, gi, { weight: Number(e.target.value) })}
                              />
                              <button
                                type="button"
                                className="btn-sm btn-danger"
                                onClick={() => removeGradeFromRow(idx, gi)}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="btn-sm"
                            style={{ alignSelf: 'flex-start' }}
                            onClick={() => addGradeToRow(idx)}
                          >
                            <Plus size={11} /> Note
                          </button>
                        </div>
                      </td>
                      <td>
                        <button type="button" className="btn-sm btn-danger" onClick={() => removeRow(idx)}>
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rawText && (
            <details>
              <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--text-muted)' }}>
                Extrahierten Rohtext anzeigen
              </summary>
              <pre
                className="mono"
                style={{
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  padding: 10,
                  fontSize: 11,
                  maxHeight: 160,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {rawText}
              </pre>
            </details>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Abbrechen</button>
          <button
            className="btn-primary"
            disabled={rows.length === 0 || importing}
            onClick={handleImport}
          >
            {importing ? 'Importiere...' : `${rows.length} Fächer importieren`}
          </button>
        </div>
      </div>
    </div>
  );
};
