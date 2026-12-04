import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';
import { BAVARIAN_SUBJECT_PRESETS } from './grades';
import { GradeType } from '../types';

// Configure PDF.js worker using Vite's URL bundling
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ScannedGrade {
  value: number;
  weight: number;
  type: GradeType;
}

export interface ScannedSubjectRow {
  id: string;
  short_name: string;
  full_name: string;
  teacher: string;
  is_promotion_subject: boolean;
  grades: ScannedGrade[];
}

export async function extractTextFromFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    onProgress?.('Lese PDF-Dokument...');
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pages: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.(`Extrahiere Seite ${i}/${pdf.numPages}...`);
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      // Group text items roughly by Y coordinate to preserve table rows
      const rows = new Map<number, Array<{ x: number; str: string }>>();
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y)!.push({ x, str: item.str });
      }
      const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
      for (const y of sortedYs) {
        const line = rows
          .get(y)!
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(' ');
        pages.push(line);
      }
    }

    const joined = pages.join('\n').trim();
    if (joined.length > 30) {
      return joined;
    }

    // Fallback: PDF is a scanned image -> render first page to canvas and OCR it
    onProgress?.('PDF enthält keinen Text-Layer. Starte OCR...');
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d')!;
    await page.render({ canvasContext: ctx, viewport }).promise;
    const result = await Tesseract.recognize(canvas, 'deu', {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          onProgress?.(`OCR läuft... ${Math.round((m.progress || 0) * 100)}%`);
        }
      },
    });
    return result.data.text;
  }

  // Image file -> Tesseract OCR
  onProgress?.('Starte Texterkennung (OCR)...');
  const result = await Tesseract.recognize(file, 'deu', {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.(`OCR läuft... ${Math.round((m.progress || 0) * 100)}%`);
      }
    },
  });
  return result.data.text;
}

const PRESET_MAP = new Map(
  BAVARIAN_SUBJECT_PRESETS.map((p) => [p.short_name.toLowerCase(), p])
);

const SUBJECT_LINE_REGEX =
  /^\s*(D|E|M|Ph|C|B|G|PuG|Geo|IT|BwR|WR|F|Ev|Rk|Eth|Ku|Mu|We|Sm|Sw|HE|Sk|Ek|Bio|Ch|De|En|Ma)\b(.*)$/i;

export function parseZwischenberichtText(rawText: string): ScannedSubjectRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ScannedSubjectRow[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(SUBJECT_LINE_REGEX);
    if (!match) continue;

    const rawShort = match[1];
    const rest = match[2].trim();
    const preset = PRESET_MAP.get(rawShort.toLowerCase());
    const shortName = preset ? preset.short_name : rawShort;
    const fullName = preset ? preset.full_name : rawShort;

    // Detect promotion 'X' marker
    const hasX = /(?:^|\s)[Xx](?:\s|$)/.test(rest);
    const isPromotion = hasX || (preset ? preset.is_promotion_subject : true);

    // Try to extract teacher name (e.g. "Hr. Müller", "Fr. Meier", or capitalized surname)
    const teacherMatch = rest.match(/(?:Hr\.|Fr\.|Herr|Frau)?\s*([A-ZÄÖÜ][a-zäöüß]{2,})/);
    const teacher = teacherMatch ? teacherMatch[0].trim() : '';

    // Extract single-digit grades (1-6) from this line
    const tokens = rest.match(/\b[1-6]\b/g) || [];
    // Check if next line contains weights (only small numbers 1 or 2)
    let weightTokens: string[] = [];
    if (i + 1 < lines.length && !SUBJECT_LINE_REGEX.test(lines[i + 1])) {
      const nextNums = lines[i + 1].match(/\b[1-3]\b/g) || [];
      if (nextNums.length > 0 && nextNums.length <= tokens.length + 2) {
        weightTokens = nextNums;
      }
    }

    const grades: ScannedGrade[] = tokens.map((valStr, idx) => {
      const value = Number(valStr);
      const parsedWeight = weightTokens[idx] ? Number(weightTokens[idx]) : idx === 0 ? 2 : 1;
      const type: GradeType =
        parsedWeight >= 2
          ? 'Schulaufgabe'
          : idx === 1
          ? 'Kurzarbeit'
          : idx === 2
          ? 'Stegreifaufgabe (Ex)'
          : 'Abfrage / Mündlich';
      return { value, weight: parsedWeight, type };
    });

    results.push({
      id: `${shortName}-${i}`,
      short_name: shortName,
      full_name: fullName,
      teacher,
      is_promotion_subject: isPromotion,
      grades,
    });
  }

  return results;
}
