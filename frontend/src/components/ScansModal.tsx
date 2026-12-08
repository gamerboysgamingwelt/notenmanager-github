import React, { useEffect, useState } from 'react';
import { Camera, Download, FileText, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../lib/api';
import {
  compressScanFile,
  deleteLocalScan,
  listLocalScans,
  LocalScanRecord,
  saveLocalScan,
} from '../lib/scanUtils';
import { Grade, Subject } from '../types';

interface ServerScan {
  id: number;
  grade_id: number;
  mime_type: string;
  page_order: number;
  created_at: string;
}

interface Props {
  isLoggedIn: boolean;
  subjects: Subject[];
  grades: Grade[];
  initialGradeId?: number;
  onClose: () => void;
  onChanged: () => void;
}

export const ScansModal: React.FC<Props> = ({
  isLoggedIn,
  subjects,
  grades,
  initialGradeId,
  onClose,
  onChanged,
}) => {
  const [selectedGradeId, setSelectedGradeId] = useState<number>(initialGradeId || grades[0]?.id || 0);
  const [enhanceDoc, setEnhanceDoc] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [serverScans, setServerScans] = useState<ServerScan[]>([]);
  const [localScans, setLocalScans] = useState<LocalScanRecord[]>([]);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [error, setError] = useState('');

  const load = async () => {
    if (isLoggedIn) {
      const res = await api<{ scans: ServerScan[] }>('/scans');
      setServerScans(res.scans);
    } else {
      const list = await listLocalScans();
      setLocalScans(list);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, [isLoggedIn]);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !selectedGradeId) return;
    setUploading(true);
    setError('');
    try {
      let order = 1;
      for (const f of files) {
        const { dataUrl, mimeType } = await compressScanFile(f, enhanceDoc);
        if (isLoggedIn) {
          await api('/scans', {
            method: 'POST',
            body: JSON.stringify({
              grade_id: selectedGradeId,
              mime_type: mimeType,
              data_base64: dataUrl,
              page_order: order++,
            }),
          });
        } else {
          await saveLocalScan(selectedGradeId, mimeType, dataUrl, order++);
        }
      }
      await load();
      onChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload fehlgeschlagen');
    } finally {
      setUploading(false);
    }
  };

  const items = isLoggedIn
    ? serverScans.map((s) => ({
        id: s.id,
        grade_id: s.grade_id,
        mime_type: s.mime_type,
        url: `/api/scans/${s.id}`,
        page_order: s.page_order,
      }))
    : localScans.map((s) => ({
        id: s.id,
        grade_id: s.grade_id,
        mime_type: s.mime_type,
        url: s.data_url,
        page_order: s.page_order,
      }));

  const handleDelete = async (id: number) => {
    if (!confirm('Diesen Scan wirklich löschen?')) return;
    if (isLoggedIn) {
      await api(`/scans/${id}`, { method: 'DELETE' });
    } else {
      await deleteLocalScan(id);
    }
    setPreviewIdx(null);
    await load();
    onChanged();
  };

  const getGradeLabel = (gid: number) => {
    const g = grades.find((x) => x.id === gid);
    if (!g) return `Note #${gid}`;
    const s = subjects.find((x) => x.id === g.subject_id);
    return `${s?.short_name || ''} · ${g.type} (${g.value}) am ${g.date}`;
  };

  const activePreview = previewIdx !== null ? items[previewIdx] : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="panel-title">
            <FileText size={15} /> Abgelegte Leistungsnachweise / Scans ({items.length})
          </span>
          <button className="btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}

          <div
            style={{
              border: '1px solid var(--border)',
              background: 'var(--surface-alt)',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Zugehörige Note</label>
                <select
                  value={selectedGradeId}
                  onChange={(e) => setSelectedGradeId(Number(e.target.value))}
                >
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {getGradeLabel(g.id)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={enhanceDoc}
                    onChange={(e) => setEnhanceDoc(e.target.checked)}
                  />
                  <span>Scan-Modus (Schwarz-Weiß / Kontrast erhöhen)</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <label
                className="btn-primary"
                style={{
                  padding: '7px 12px',
                  cursor: grades.length ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Camera size={14} />
                <span>{uploading ? 'Optimiere & speichere...' : 'Kamera / Datei wählen (Mehrfach-Upload)'}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  multiple
                  disabled={!grades.length || uploading}
                  onChange={handleFiles}
                  style={{ display: 'none' }}
                />
              </label>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Fotos werden automatisch auf max. 1600px komprimiert ({isLoggedIn ? 'geschützter Server-Upload' : 'lokale IndexedDB'}).
              </span>
            </div>
          </div>

          {items.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Noch keine Leistungsnachweise abgelegt.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid var(--border)',
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    background: 'var(--surface)',
                  }}
                >
                  <div
                    onClick={() => {
                      setPreviewIdx(idx);
                      setZoom(1);
                    }}
                    style={{
                      height: 110,
                      background: 'var(--surface-alt)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      overflow: 'hidden',
                    }}
                  >
                    {item.mime_type === 'application/pdf' ? (
                      <span className="badge">PDF-Dokument</span>
                    ) : (
                      <img src={item.url} alt="Scan" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 600 }}>{getGradeLabel(item.grade_id)}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <a href={item.url} download={`scan-${item.id}`} className="btn-sm" style={{ border: '1px solid var(--border-strong)', padding: '2px 6px' }}>
                      <Download size={11} />
                    </a>
                    <button type="button" className="btn-sm btn-danger" onClick={() => handleDelete(item.id)}>
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose}>Schließen</button>
        </div>
      </div>

      {activePreview && (
        <div className="modal-backdrop" style={{ zIndex: 200 }} onClick={() => setPreviewIdx(null)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="panel-title">
                Vorschau ({(previewIdx ?? 0) + 1} / {items.length}) — {getGradeLabel(activePreview.grade_id)}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                  <ZoomOut size={12} />
                </button>
                <button className="btn-sm" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>
                  <ZoomIn size={12} />
                </button>
                <button
                  className="btn-sm"
                  disabled={(previewIdx ?? 0) <= 0}
                  onClick={() => setPreviewIdx((i) => (i !== null ? Math.max(0, i - 1) : 0))}
                >
                  Zurück
                </button>
                <button
                  className="btn-sm"
                  disabled={(previewIdx ?? 0) >= items.length - 1}
                  onClick={() => setPreviewIdx((i) => (i !== null ? Math.min(items.length - 1, i + 1) : 0))}
                >
                  Weiter
                </button>
                <button className="btn-sm" onClick={() => setPreviewIdx(null)}>
                  <X size={13} />
                </button>
              </div>
            </div>
            <div className="modal-body" style={{ alignItems: 'center', maxHeight: '75vh', overflow: 'auto' }}>
              {activePreview.mime_type === 'application/pdf' ? (
                <iframe src={activePreview.url} title="PDF" style={{ width: '100%', height: '65vh', border: 'none' }} />
              ) : (
                <img
                  src={activePreview.url}
                  alt="Scan Vorschau"
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', maxWidth: '100%' }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
