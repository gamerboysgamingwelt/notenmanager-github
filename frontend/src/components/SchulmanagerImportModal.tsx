import React, { useCallback, useEffect, useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import { ClipboardPaste, ImageUp, Trash2, X } from 'lucide-react';
import {
  EXAM_KIND_OPTIONS,
  ExamKind,
  ParsedSchulmanagerExam,
  parseSchulmanagerExamText,
} from '../lib/schulmanagerParser';
import { Subject } from '../types';

interface Props {
  subjects: Subject[];
  onImport: (items: ParsedSchulmanagerExam[]) => Promise<void>;
  onClose: () => void;
}

export const SchulmanagerImportModal: React.FC<Props> = ({ subjects, onImport, onClose }) => {
  const [tab, setTab] = useState<'screenshot' | 'text'>('screenshot');
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<ParsedSchulmanagerExam[]>([]);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runParse = useCallback(
    (text: string) => {
      const parsed = parseSchulmanagerExamText(text, subjects);
      setRows(parsed);
      if (parsed.length === 0) {
        setStatusMsg({
          type: 'error',
          text: 'Es wurden leider keine Termine erkannt. Schreib z. B. „17.12. Mathe Schulaufgabe“ oder „Physik Fr., 11.12., 4. Stunde“.',
        });
      } else {
        setStatusMsg({
          type: 'info',
          text: `${parsed.length} ${parsed.length === 1 ? 'Prüfungstermin' : 'Prüfungstermine'} erkannt. Kurz drüberschauen und direkt übernehmen:`,
        });
      }
    },
    [subjects]
  );

  const processImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setStatusMsg({ type: 'error', text: 'Bitte wähle eine Bilddatei (PNG, JPG, WebP) aus.' });
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setOcrRunning(true);
      setStatusMsg(null);
      setOcrProgress('Starte Texterkennung (Deutsch)...');

      try {
        const result = await Tesseract.recognize(file, 'deu', {
          logger: (m) => {
            if (m.status === 'recognizing text' && typeof m.progress === 'number') {
              setOcrProgress(`Texterkennung läuft: ${Math.round(m.progress * 100)} %`);
            } else if (m.status === 'loading language traineddata') {
              setOcrProgress('Lade deutsches Sprachpaket...');
            }
          },
        });
        const extracted = result.data.text || '';
        setRawText(extracted);
        runParse(extracted);
      } catch (err: unknown) {
        setStatusMsg({
          type: 'error',
          text:
            err instanceof Error
              ? `OCR fehlgeschlagen: ${err.message}`
              : 'Texterkennung fehlgeschlagen.',
        });
      } finally {
        setOcrRunning(false);
        setOcrProgress('');
      }
    },
    [previewUrl, runParse]
  );

  // Globales Strg+V / Cmd+V Einfügen von Screenshots unterstützen
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (tab !== 'screenshot' || ocrRunning) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [tab, ocrRunning, processImageFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const updateRow = (id: string, patch: Partial<ParsedSchulmanagerExam>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const selectedRows = rows.filter((r) => r.selected);

  const handleConfirmImport = async () => {
    if (selectedRows.length === 0) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await onImport(selectedRows);
      onClose();
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Übernahme fehlgeschlagen.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">Prüfungen &amp; Termine importieren</span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Funktioniert mit <strong>WebUntis, Schulmanager Online, Eltern-Portal, bycs/mebis, IServ, EduPage</strong> oder einfach einer kopierten Liste aus dem Klassenchat — per Screenshot (lokale OCR) oder Text.
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
            <button
              type="button"
              className={tab === 'screenshot' ? 'btn-primary' : ''}
              onClick={() => setTab('screenshot')}
            >
              <ImageUp size={13} />
              Screenshot hochladen
            </button>
            <button
              type="button"
              className={tab === 'text' ? 'btn-primary' : ''}
              onClick={() => setTab('text')}
            >
              <ClipboardPaste size={13} />
              Text einfügen
            </button>
          </div>

          {/* Tab 1: Screenshot Upload & Strg+V */}
          {tab === 'screenshot' && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) processImageFile(file);
              }}
              style={{
                border: '1px dashed var(--border-strong)',
                borderRadius: 2,
                padding: 14,
                background: 'var(--surface-alt)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                textAlign: 'center',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processImageFile(file);
                }}
              />
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                Screenshot hier ablegen, auswählen oder direkt mit Strg+V einfügen
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Verarbeitung erfolgt vollständig lokal im Browser (Tesseract OCR, Sprache: Deutsch).
              </div>
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => fileInputRef.current?.click()}
              >
                Bilddatei auswählen
              </button>

              {ocrRunning && (
                <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600, marginTop: 4 }}>
                  {ocrProgress || 'Texterkennung läuft...'}
                </div>
              )}

              {previewUrl && !ocrRunning && (
                <img
                  src={previewUrl}
                  alt="Hochgeladener Screenshot"
                  style={{
                    maxHeight: 130,
                    maxWidth: '100%',
                    border: '1px solid var(--border)',
                    borderRadius: 2,
                    marginTop: 4,
                  }}
                />
              )}
            </div>
          )}

          {/* Tab 2: Text einfügen */}
          {tab === 'text' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                rows={5}
                className="mono"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Beispiele (jedes Format klappt):\n17.12. Mathematik 2. Schulaufgabe\nPhysik  Fr., 11.12., 4. Stunde\nDi 15.12. Politik und Gesellschaft Kurzarbeit\n2026-12-18 Englisch Stegreifaufgabe'
                }
                style={{ width: '100%', resize: 'vertical', fontSize: 12 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!rawText.trim()}
                  onClick={() => runParse(rawText)}
                >
                  Termine erkennen
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div className={`alert ${statusMsg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {statusMsg.text}
            </div>
          )}

          {/* Bearbeitbare Vorschau-Tabelle */}
          {rows.length > 0 && (
            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Erkannte Termine ({selectedRows.length} von {rows.length} ausgewählt)
              </div>
              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 2 }}>
                <table className="subject-table" style={{ fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 28, textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={selectedRows.length === rows.length}
                          onChange={(e) =>
                            setRows((prev) => prev.map((r) => ({ ...r, selected: e.target.checked })))
                          }
                          aria-label="Alle auswählen"
                        />
                      </th>
                      <th style={{ width: 130 }}>Fach</th>
                      <th style={{ width: 130 }}>Datum</th>
                      <th style={{ width: 150 }}>Prüfungsart</th>
                      <th>Stunde / Hinweis</th>
                      <th style={{ width: 34 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const hasUserSubject = subjects.some((s) => s.short_name === row.subjectHint);
                      return (
                        <tr key={row.id}>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                            />
                          </td>
                          <td>
                            <select
                              value={row.subjectHint}
                              onChange={(e) => updateRow(row.id, { subjectHint: e.target.value })}
                              style={{ width: '100%' }}
                            >
                              {!hasUserSubject && (
                                <option value={row.subjectHint}>{row.subjectHint || row.rawSubject}</option>
                              )}
                              {subjects.map((s) => (
                                <option key={s.id} value={s.short_name}>
                                  {s.short_name} – {s.full_name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="date"
                              className="num"
                              value={row.date}
                              onChange={(e) => updateRow(row.id, { date: e.target.value })}
                              style={{ width: '100%' }}
                            />
                          </td>
                          <td>
                            <select
                              value={row.examType}
                              onChange={(e) =>
                                updateRow(row.id, { examType: e.target.value as ExamKind })
                              }
                              style={{ width: '100%' }}
                            >
                              {EXAM_KIND_OPTIONS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              value={row.lesson}
                              onChange={(e) => updateRow(row.id, { lesson: e.target.value })}
                              placeholder="z. B. 4. Stunde"
                              style={{ width: '100%' }}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              className="btn-sm btn-danger"
                              onClick={() => removeRow(row.id)}
                              title="Zeile entfernen"
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              paddingTop: 8,
              borderTop: '1px solid var(--border)',
            }}
          >
            <button type="button" onClick={onClose}>
              Abbrechen
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={saving || selectedRows.length === 0}
              onClick={handleConfirmImport}
            >
              {saving
                ? 'Übernehme...'
                : `Alle markierten übernehmen (${selectedRows.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
