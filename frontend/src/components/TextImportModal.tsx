import React, { useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import { api } from '../lib/api';
import { BAVARIAN_SUBJECT_PRESETS } from '../lib/grades';
import { GradeType, GradingScale } from '../types';

interface Props {
  scale: GradingScale;
  onClose: () => void;
  onImported: () => void;
}

interface ParsedLine {
  short_name: string;
  full_name: string;
  grades: Array<{ value: number; weight: number; type: GradeType }>;
}

const PRESET_MAP = new Map(BAVARIAN_SUBJECT_PRESETS.map((p) => [p.short_name.toLowerCase(), p.full_name]));

function parseSmartText(text: string, scale: GradingScale): ParsedLine[] {
  const maxVal = scale === '0-15' ? 15 : 6;
  const minVal = scale === '0-15' ? 0 : 1;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedLine[] = [];

  for (const line of lines) {
    // Format examples: "M: SA 2, Ex 3, KA 2" or "Deutsch 2 3 1" or "Ph: 12 10"
    const m = line.match(/^([A-Za-zÄÖÜäöüß]{1,12})[:\s-]+(.+)$/);
    if (!m) continue;
    const rawKey = m[1].trim();
    const rest = m[2].trim();

    const fullName = PRESET_MAP.get(rawKey.toLowerCase()) || rawKey;
    const shortName = rawKey.length <= 4 ? rawKey : rawKey.slice(0, 3);

    const grades: Array<{ value: number; weight: number; type: GradeType }> = [];
    const tokens = rest.split(/[,;]+/).map((t) => t.trim()).filter(Boolean);

    for (const tok of tokens) {
      const nums = tok.match(/\b\d{1,2}\b/g);
      if (!nums) continue;
      const lower = tok.toLowerCase();
      const isSA = /\b(sa|schulaufgabe|klausur)\b/.test(lower);
      const isKA = /\b(ka|kurzarbeit)\b/.test(lower);
      const isEx = /\b(ex|stegreif)\b/.test(lower);
      const type: GradeType = isSA
        ? 'Schulaufgabe'
        : isKA
        ? 'Kurzarbeit'
        : isEx
        ? 'Stegreifaufgabe (Ex)'
        : 'Abfrage / Mündlich';
      const weight = isSA ? 2 : 1;

      for (const nStr of nums) {
        const val = Number(nStr);
        if (val >= minVal && val <= maxVal) {
          grades.push({ value: val, weight, type });
        }
      }
    }

    if (grades.length > 0) {
      out.push({ short_name: shortName, full_name: fullName, grades });
    }
  }
  return out;
}

export const TextImportModal: React.FC<Props> = ({ scale, onClose, onImported }) => {
  const [text, setText] = useState('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const parsed = parseSmartText(text, scale);

  const handleImport = async () => {
    if (!parsed.length) return;
    setImporting(true);
    setError('');
    const today = new Date().toISOString().slice(0, 10);
    try {
      await api('/subjects/bulk-import', {
        method: 'POST',
        body: JSON.stringify({
          items: parsed.map((p) => ({
            short_name: p.short_name,
            full_name: p.full_name,
            teacher: '',
            is_promotion_subject: true,
            grades: p.grades.map((g) => ({
              value: g.value,
              weight: g.weight,
              type: g.type,
              date: today,
              note: 'Smart Text-Import',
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
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <ClipboardPaste size={14} /> Smart Text-Import
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Füge Notenzeilen per Copy-Paste ein (eine Zeile pro Fach). Beispiel:
            <pre
              className="num"
              style={{
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                padding: 8,
                margin: '6px 0 0',
                fontSize: 12,
              }}
            >
              {scale === '0-15'
                ? 'M: Klausur 12, Ex 10, Mdl 13\nD: Klausur 11, Referat 14'
                : 'M: SA 2, Ex 3, KA 2\nD: SA 2, Mdl 1'}
            </pre>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Notenzeilen hier einfügen..."
          />

          {parsed.length > 0 && (
            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 10 }}>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Erkannt: {parsed.length} Fächer, {parsed.reduce((a, b) => a + b.grades.length, 0)} Noten
              </div>
              {parsed.map((p, i) => (
                <div key={i} style={{ fontSize: 12, padding: '2px 0' }}>
                  <strong>{p.short_name}</strong> ({p.full_name}):{' '}
                  {p.grades.map((g, gi) => (
                    <span key={gi} className="badge num" style={{ marginRight: 4 }}>
                      {g.value} ({g.type === 'Schulaufgabe' ? 'SA 2×' : '1×'})
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Abbrechen</button>
          <button className="btn-primary" disabled={parsed.length === 0 || importing} onClick={handleImport}>
            {importing ? 'Importiere...' : 'Noten importieren'}
          </button>
        </div>
      </div>
    </div>
  );
};
