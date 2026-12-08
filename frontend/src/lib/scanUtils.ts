export interface LocalScanRecord {
  id: number;
  grade_id: number;
  mime_type: string;
  data_url: string;
  page_order: number;
  created_at: string;
}

const DB_NAME = 'bayern_notenmanager_scans_db';
const STORE_NAME = 'scans';

function openScanDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('grade_id', 'grade_id', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalScan(
  gradeId: number,
  mimeType: string,
  dataUrl: string,
  pageOrder = 1
): Promise<LocalScanRecord> {
  const db = await openScanDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const rec = {
      grade_id: gradeId,
      mime_type: mimeType,
      data_url: dataUrl,
      page_order: pageOrder,
      created_at: new Date().toISOString(),
    };
    const req = store.add(rec);
    req.onsuccess = () => resolve({ ...rec, id: Number(req.result) });
    req.onerror = () => reject(req.error);
  });
}

export async function listLocalScans(gradeId?: number): Promise<LocalScanRecord[]> {
  const db = await openScanDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = gradeId !== undefined ? store.index('grade_id').getAll(gradeId) : store.getAll();
    req.onsuccess = () => resolve((req.result as LocalScanRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLocalScan(id: number): Promise<void> {
  const db = await openScanDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function compressScanFile(
  file: File,
  enhanceDocument: boolean
): Promise<{ dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' | 'application/pdf' }> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { dataUrl, mimeType: 'application/pdf' };
  }

  const bitmap = await createImageBitmap(file);
  const maxW = 1600;
  const scale = bitmap.width > maxW ? maxW / bitmap.width : 1;
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, w, h);

  if (enhanceDocument) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const contrast = 1.45;
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const adj = Math.min(255, Math.max(0, (gray - 128) * contrast + 138));
      d[i] = adj;
      d[i + 1] = adj;
      d[i + 2] = adj;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  let dataUrl = canvas.toDataURL('image/webp', 0.82);
  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    mimeType = 'image/jpeg';
  }
  return { dataUrl, mimeType };
}
