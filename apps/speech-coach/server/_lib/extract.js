// Turn uploaded files into plain text. Supported: txt, md, docx, pdf, hwp, and images (via a vision model).
// Uploads are untrusted. Parsers run on bytes only, nothing is executed, and nothing is stored.
import { unzipSync, strFromU8 } from 'fflate';
import { extractText as pdfExtractText } from 'unpdf';
import HWP from 'hwp.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

export function detectKind(name, bytes) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  const head = bytes.subarray(0, 8);
  const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46; // %PDF
  const isZip = head[0] === 0x50 && head[1] === 0x4b; // PK
  const isOle = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0; // OLE2 (hwp)
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isJpg = head[0] === 0xff && head[1] === 0xd8;
  const isWebp = strFromU8(bytes.subarray(0, 12)).startsWith('RIFF') && strFromU8(bytes.subarray(8, 12)) === 'WEBP';

  if (isPdf) return 'pdf';
  if (isPng || isJpg || isWebp || IMAGE_MIME[ext]) return 'image';
  if (isOle && ext === 'hwp') return 'hwp';
  if (isZip && (ext === 'docx' || ext === '')) return 'docx';
  if (ext === 'txt' || ext === 'md' || ext === 'markdown') return 'text';
  return 'unknown';
}

export function decodeText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Many Korean .txt files are EUC-KR (CP949 family). Fall back to it.
    return new TextDecoder('euc-kr').decode(bytes);
  }
}

export function docxToText(bytes) {
  const files = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' });
  const xml = files['word/document.xml'];
  if (!xml) throw new Error('docx has no word/document.xml');
  const doc = strFromU8(xml);
  // One line per paragraph, text taken from <w:t> runs.
  const paragraphs = doc.split(/<\/w:p>/).map((p) => {
    const runs = [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]);
    return runs.join('');
  });
  return decodeEntities(paragraphs.filter((p) => p.trim()).join('\n'));
}

function decodeEntities(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

export async function pdfToText(bytes) {
  const { text } = await pdfExtractText(new Uint8Array(bytes), { mergePages: true });
  return Array.isArray(text) ? text.join('\n') : String(text || '');
}

// hwp.js 0.0.3 structure: section.content is a list of paragraphs. Each paragraph has
// content (characters, numeric type 0 with a string value) and controls (tables, boxes).
// Table cells are items whose own content holds more paragraphs, so walk recursively.
const isHwpChar = (c) => Boolean(c) && c.type === 0 && typeof c.value === 'string';

export function walkHwpNodes(node, lines = []) {
  if (Array.isArray(node)) {
    for (const n of node) walkHwpNodes(n, lines);
    return lines;
  }
  if (!node || typeof node !== 'object') return lines;
  if (Array.isArray(node.content)) {
    const text = node.content.filter(isHwpChar).map((c) => c.value).join('').trim();
    if (text) lines.push(text);
    for (const child of node.content) if (child && typeof child === 'object' && !isHwpChar(child)) walkHwpNodes(child, lines);
  }
  if (Array.isArray(node.controls)) walkHwpNodes(node.controls, lines);
  if (Array.isArray(node.items)) walkHwpNodes(node.items, lines);
  // Table controls keep their cells at control.content.items (content is an object, not an array).
  if (node.content && typeof node.content === 'object' && !Array.isArray(node.content) && Array.isArray(node.content.items)) {
    walkHwpNodes(node.content.items, lines);
  }
  return lines;
}

export function hwpToText(bytes) {
  // hwp.js 0.0.3 defaults to base64 input. Passing { type: 'array' } with raw bytes is the working path.
  const doc = HWP.parse(new Uint8Array(bytes), { type: 'array' });
  return walkHwpNodes(doc.sections || []).join('\n');
}

/**
 * Extract text from an uploaded file. Images return kind 'image' and need a vision step.
 * @returns {Promise<{kind: string, text: string, mime?: string}>}
 */
export async function extractUpload(name, bytes) {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new Error(`file exceeds ${MAX_UPLOAD_BYTES} bytes`);
  const kind = detectKind(name, bytes);
  switch (kind) {
    case 'text':
      return { kind, text: decodeText(bytes) };
    case 'docx':
      return { kind, text: docxToText(bytes) };
    case 'pdf':
      return { kind, text: await pdfToText(bytes) };
    case 'hwp':
      return { kind, text: hwpToText(bytes) };
    case 'image': {
      const ext = String(name).split('.').pop().toLowerCase();
      return { kind, text: '', mime: IMAGE_MIME[ext] || 'image/png' };
    }
    default:
      throw new Error(`unsupported file type: ${name}`);
  }
}

/** Build a Gemini generateContent request that reads text from an image. Caller adds the key. */
export function buildImageTextRequest({ mime, base64, instruction = 'Transcribe all text in this image, preserving line breaks. Output only the text.' }) {
  return {
    contents: [{ role: 'user', parts: [{ text: instruction }, { inlineData: { mimeType: mime, data: base64 } }] }],
  };
}
