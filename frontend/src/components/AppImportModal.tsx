import React, { useCallback, useEffect, useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import { ClipboardPaste, FileSpreadsheet, ImageUp, Trash2, X } from 'lucide-react';
import {
  buildRowsFromCsv,
  CsvParsePreview,
  ImportedGradeRow,
  inspectCsvText,
  parseFreeformGradesText,
  parseJsonBackupGrades,
} from '../lib/appImportParser';
import { GradingScale, Subject } from '../types';

export type AppImportMode = 'merge' | 'replace';

interface Props {
  subjects: Subject[];
  scale: GradingScale;
  onImport: (rows: ImportedGradeRow[], mode: AppImportMode) => Promise<void>;
  onClose: () => void;
}

export const AppImportModal: React.FC<Props> = ({ subjects, scale, onImport, onClose }) => {
  const [tab, setTab] = useState<'file' | 'screenshot' | 'text'>('file');
  const [csvPreview, setCsvPreview] = useState<CsvParsePreview | null>(null);
  const [rows, setRows] = useState<ImportedGradeRow[]>([]);
  const [rawText, setRawText] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'info' | 'warn' | 'error'; text: string } | null>(
    null
  );
  const [importMode, setImportMode] = useState<AppImportMode>('merge');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File) => {
    setStatusMsg(null);
    setCsvPreview(null);
    try {
      const content = await file.text();
      if (file.name.toLowerCase().endsWith('.json') || content.trim().startsWith('{') || content.trim().startsWith('[')) {
        const parsed = parseJsonBackupGrades(content, subjects, scale);
        setRows(parsed);
        setStatusMsg(
          parsed.length > 0
            ? { type: 'info', text: `JSON-Backup eingelesen: ${parsed.length} Noten erkannt.` }
            : { type: 'error', text: 'Keine gültigen Noten in der JSON-Datei gefunden.' }
        );
      } else {
        const preview = inspectCsvText(content);
        setCsvPreview(preview);
        const built = buildRowsFromCsv(preview, subjects, scale);
        setRows(built);
        setStatusMsg(
          built.length > 0
            ? {
                type: 'info',
                text: `CSV erkannt (Trennzeichen „${preview.delimiter}“): ${built.length} Noten bereit zur Prüfung.`,
              }
            : {
                type: 'warn',
                text: 'CSV geladen, aber keine Noten erkannt. Bitte Spaltenzuordnung unten anpassen.',
              }
        );
      }
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? `Datei konnte nicht gelesen werden: ${err.message}` : 'Lesefehler.',
      });
    }
  };

  const updateCsvMapping = (field: keyof CsvParsePreview['mapping'], colIdx: number) => {
    if (!csvPreview) return;
    const nextPreview: CsvParsePreview = {
      ...csvPreview,
      mapping: { ...csvPreview.mapping, [field]: colIdx },
    };
    setCsvPreview(nextPreview);
    const built = buildRowsFromCsv(nextPreview, subjects, scale);
    setRows(built);
  };

  const processScreenshots = useCallback(
    async (files: FileList | File[]) => {
      const imgFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (imgFiles.length === 0) {
        setStatusMsg({ type: 'error', text: 'Bitte wähle eine oder mehrere Bilddateien (PNG/JPG) aus.' });
        return;
      }
      setOcrRunning(true);
      setStatusMsg(null);
      let combinedText = '';
      try {
        for (let i = 0; i < imgFiles.length; i++) {
          const f = imgFiles[i];
          setOcrProgress(`Screenshot ${i + 1}/${imgFiles.length}: Texterkennung (Deutsch)...`);
          const res = await Tesseract.recognize(f, 'deu', {
            logger: (m) => {
              if (m.status === 'recognizing text' && typeof m.progress === 'number') {
                setOcrProgress(
                  `Screenshot ${i + 1}/${imgFiles.length}: ${Math.round(m.progress * 100)} %`
                );
              }
            },
          });
          combinedText += `\n${res.data.text || ''}`;
        }
        setRawText(combinedText.trim());
        const parsed = parseFreeformGradesText(combinedText, subjects, scale);
        setRows(parsed);
        setStatusMsg(
          parsed.length > 0
            ? {
                type: 'info',
                text: `${parsed.length} Noten aus ${imgFiles.length} Screenshot(s) erkannt. Bitte vor dem Speichern prüfen.`,
              }
            : {
                type: 'warn',
                text: 'Keine strukturierten Notenzeilen im Screenshot erkannt. Du kannst den erkannten Text im Tab „Text / Copy-Paste“ nachbearbeiten.',
              }
        );
      } catch (err: unknown) {
        setStatusMsg({
          type: 'error',
          text: err instanceof Error ? `OCR-Fehler: ${err.message}` : 'Texterkennung fehlgeschlagen.',
        });
      } finally {
        setOcrRunning(false);
        setOcrProgress('');
      }
    },
    [subjects, scale]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (tab !== 'screenshot' || ocrRunning) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        processScreenshots(pastedFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tab, ocrRunning, processScreenshots]);

  const handleParseText = () => {
    const parsed = parseFreeformGradesText(rawText, subjects, scale);
    setRows(parsed);
    setStatusMsg(
      parsed.length > 0
        ? { type: 'info', text: `${parsed.length} Noten aus dem Text erkannt.` }
        : {
            type: 'error',
            text: 'Keine Noten erkannt. Beispielformat: „Mathe: SA 2, Ex 1, Mündlich 2“ oder „Deutsch – SA: 3 | Ex: 2, 1“.',
          }
    );
  };

  const selectedRows = rows.filter((r) => r.selected);

  const handleConfirm = async () => {
    if (selectedRows.length === 0) return;
    if (importMode === 'replace' && !replaceConfirmed) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await onImport(selectedRows, importMode);
      onClose();
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Import fehlgeschlagen.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 820 }}
      >
        <div className="modal-header">
          <span className="panel-title">Noten aus jeder App oder Tabelle importieren</span>
          <button type="button" className="btn-sm" onClick={onClose} aria-label="Schließen">
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Hol deine bestehenden Fächer und Noten einfach rüber — egal ob aus <strong>Noten-App, Beste Schule, Schulmanager, WebUntis, Excel/Google Sheets, JSON-Backups</strong> oder direkt per Screenshot/Copy-Paste.
          </div>

          {/* 3 Tabs */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
            <button
              type="button"
              className={tab === 'file' ? 'btn-primary' : ''}
              onClick={() => setTab('file')}
            >
              <FileSpreadsheet size={13} />
              Datei-Import (CSV / JSON)
            </button>
            <button
              type="button"
              className={tab === 'screenshot' ? 'btn-primary' : ''}
              onClick={() => setTab('screenshot')}
            >
              <ImageUp size={13} />
              Screenshot-Import (OCR)
            </button>
            <button
              type="button"
              className={tab === 'text' ? 'btn-primary' : ''}
              onClick={() => setTab('text')}
            >
              <ClipboardPaste size={13} />
              Text / Copy-Paste
            </button>
          </div>

          {/* Tab 1: CSV / JSON */}
          {tab === 'file' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 2,
                  padding: 14,
                  background: 'var(--surface-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                    CSV-Tabelle oder JSON-Backup hochladen
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    Trennzeichen (<code>;</code> oder <code>,</code>) und Dezimalkomma (<code>1,5</code> → <code>1.5</code>) werden automatisch erkannt.
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,.json,text/csv,application/json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
                <button type="button" onClick={() => fileInputRef.current?.click()}>
                  Datei auswählen
                </button>
              </div>

              {csvPreview && csvPreview.headers.length > 0 && (
                <div style={{ border: '1px solid var(--border)', borderRadius: 2, padding: 10 }}>
                  <div className="form-label" style={{ marginBottom: 6 }}>
                    Spaltenzuordnung (CSV)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }}>
                    {(
                      [
                        ['subject', 'Fach'],
                        ['value', scale === '0-15' ? 'Punkte (0–15)' : 'Note (1–6)'],
                        ['type', 'Gewichtung / Art'],
                        ['date', 'Datum'],
                        ['note', 'Notiz'],
                      ] as const
                    ).map(([key, lbl]) => (
                      <div key={key} className="form-field">
                        <label className="form-label">{lbl}</label>
                        <select
                          value={csvPreview.mapping[key]}
                          onChange={(e) => updateCsvMapping(key, Number(e.target.value))}
                        >
                          <option value={-1}>– Nicht zuordnen –</option>
                          {csvPreview.headers.map((h, i) => (
                            <option key={i} value={i}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Screenshot OCR */}
          {tab === 'screenshot' && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.length) processScreenshots(e.dataTransfer.files);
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
                ref={imgInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.length) processScreenshots(e.target.files);
                }}
              />
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                Einen oder mehrere Screenshots ablegen, auswählen oder per Strg+V einfügen
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Erkennt Zeilen wie „Mathematik: 2, 3, 2“ oder „Deutsch – SA: 3 | Ex: 2, 1“ lokal im Browser (Tesseract OCR).
              </div>
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => imgInputRef.current?.click()}
              >
                Screenshot(s) auswählen
              </button>
              {ocrRunning && (
                <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
                  {ocrProgress || 'Texterkennung läuft...'}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Text / Copy-Paste */}
          {tab === 'text' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                rows={5}
                className="mono"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Beispiele:\nMathe: SA 2, Ex 1, Mündlich 2\nDeutsch – SA: 3 | Ex: 2, 1\nEnglisch: 2, 3, 2'
                }
                style={{ width: '100%', resize: 'vertical', fontSize: 12 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!rawText.trim()}
                  onClick={handleParseText}
                >
                  Noten erkennen
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`alert ${
                statusMsg.type === 'error'
                  ? 'alert-error'
                  : statusMsg.type === 'warn'
                  ? 'alert-warn'
                  : 'alert-success'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Vorschau-Tabelle */}
          {rows.length > 0 && (
            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Vorschau ({selectedRows.length} von {rows.length} Noten ausgewählt)
              </div>
              <div
                className="table-wrap"
                style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 2 }}
              >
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
                        />
                      </th>
                      <th>Fach</th>
                      <th style={{ width: 72 }}>{scale === '0-15' ? 'Pkt.' : 'Note'}</th>
                      <th style={{ width: 130 }}>Art</th>
                      <th style={{ width: 58 }}>Gew.</th>
                      <th style={{ width: 122 }}>Datum</th>
                      <th style={{ width: 32 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={r.selected}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, selected: e.target.checked } : x))
                              )
                            }
                          />
                        </td>
                        <td>
                          <input
                            value={r.subjectName}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, subjectName: e.target.value } : x))
                              )
                            }
                            style={{ width: '100%' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step={scale === '0-15' ? '1' : '0.5'}
                            min={scale === '0-15' ? 0 : 1}
                            max={scale === '0-15' ? 15 : 6}
                            className="num"
                            value={r.value}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, value: Number(e.target.value) } : x
                                )
                              )
                            }
                            style={{ width: '100%' }}
                          />
                        </td>
                        <td>
                          <select
                            value={r.type}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              const nextWeight = nextType === 'Schulaufgabe' ? 2 : 1;
                              setRows((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, type: nextType, weight: nextWeight } : x
                                )
                              );
                            }}
                            style={{ width: '100%' }}
                          >
                            <option value="Schulaufgabe">Schulaufgabe</option>
                            <option value="Kurzarbeit">Kurzarbeit</option>
                            <option value="Stegreifaufgabe">Stegreifaufgabe</option>
                            <option value="Mündlich">Mündlich</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            max={4}
                            className="num"
                            value={r.weight}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, weight: Number(e.target.value) || 1 } : x
                                )
                              )
                            }
                            style={{ width: '100%' }}
                          />
                        </td>
                        <td>
                          <input
                            type="date"
                            className="num"
                            value={r.date}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, date: e.target.value } : x))
                              )
                            }
                            style={{ width: '100%' }}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            className="btn-sm btn-danger"
                            onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                            title="Entfernen"
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Import-Modus Auswahl */}
              <div
                style={{
                  marginTop: 10,
                  padding: 10,
                  border: '1px solid var(--border)',
                  borderRadius: 2,
                  background: 'var(--surface-alt)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="form-label">Import-Modus</div>
                <label className="checkbox-row" style={{ fontSize: 12.5 }}>
                  <input
                    type="radio"
                    name="app_import_mode"
                    checked={importMode === 'merge'}
                    onChange={() => {
                      setImportMode('merge');
                      setReplaceConfirmed(false);
                    }}
                  />
                  <span>
                    <strong>Mit bestehenden Daten zusammenführen</strong> (legt fehlende Fächer neu an und ergänzt Noten, ohne vorhandene zu löschen)
                  </span>
                </label>
                <label className="checkbox-row" style={{ fontSize: 12.5 }}>
                  <input
                    type="radio"
                    name="app_import_mode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>
                    <strong>Aktuelles Schuljahr ersetzen</strong> (vorhandene Noten werden vor dem Import entfernt)
                  </span>
                </label>
                {importMode === 'replace' && (
                  <label className="checkbox-row" style={{ fontSize: 12, color: 'var(--bad)', marginLeft: 20 }}>
                    <input
                      type="checkbox"
                      checked={replaceConfirmed}
                      onChange={(e) => setReplaceConfirmed(e.target.checked)}
                    />
                    <span>Ich bestätige, dass die bisherigen Noten im aktuellen Schuljahr ersetzt werden sollen.</span>
                  </label>
                )}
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
              disabled={
                saving ||
                selectedRows.length === 0 ||
                (importMode === 'replace' && !replaceConfirmed)
              }
              onClick={handleConfirm}
            >
              {saving ? 'Importiere...' : `${selectedRows.length} Noten übernehmen`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
