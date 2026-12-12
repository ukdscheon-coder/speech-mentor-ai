import type { Config } from '@netlify/functions';
import type { AudioPayload } from '../src/core/types';
import { analyzeFormat } from './_lib/format-profile.js';
import { aiAvailable, generateJson } from './_lib/ai';
import { extractUpload } from './_lib/extract.js';
import { HttpError, MAX_AUDIO_BASE64, handler, json, rateLimit, readJson, str } from './_lib/http';

/**
 * POST /api/materials
 * - { text }                    : 붙여넣은 자료의 형식·금액 검산
 * - { name, base64 }            : 업로드 파일(PDF, DOCX, HWP, TXT, 사진)에서 글자를 뽑은 뒤 같은 검산
 * 자료 원문은 저장하지 않습니다. 응답에는 형식 프로필(글자 없음)과 검산 결과만 담깁니다.
 */
export const MAX_MATERIAL_CHARS = 200_000;

const IMAGE_PROMPT = '이미지 안의 모든 글자를 줄바꿈을 살려 그대로 옮기세요. 설명 없이 글자만.';
const IMAGE_SCHEMA = { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] };

export default handler(async (req) => {
  const body = await readJson<{ text?: unknown; name?: unknown; base64?: unknown }>(req);
  let text = str(body.text, MAX_MATERIAL_CHARS);

  if (typeof body.base64 === 'string' && body.base64.length > 0) {
    if (body.base64.length > MAX_AUDIO_BASE64) throw new HttpError(413, '파일이 너무 커요. 4MB 이하로 올려 주세요.');
    const name = str(body.name, 200) || 'upload.txt';
    const bytes = new Uint8Array(Buffer.from(body.base64.replace(/^data:[^,]+,/, ''), 'base64'));
    let extracted;
    try {
      extracted = await extractUpload(name, bytes);
    } catch {
      throw new HttpError(415, '지원하지 않거나 읽을 수 없는 파일이에요. PDF, DOCX, HWP, TXT, 사진을 올려 주세요.');
    }
    text = extracted.text;
    if (extracted.kind === 'image') {
      if (!aiAvailable()) throw new HttpError(503, '사진 글자 읽기는 AI 기능이 켜져 있을 때만 가능해요. 텍스트로 붙여넣어 주세요.');
      const audio: AudioPayload = { base64: Buffer.from(bytes).toString('base64'), mimeType: extracted.mime ?? 'image/png' };
      const { data } = await generateJson<{ text: string }>({ system: '', prompt: IMAGE_PROMPT, audio, schema: IMAGE_SCHEMA, temperature: 0 });
      text = str(data.text, MAX_MATERIAL_CHARS);
    }
    return json({ kind: extracted.kind, format: analyzeFormat(text) });
  }

  if (!text.trim()) throw new HttpError(400, '분석할 텍스트나 파일이 없습니다.');
  return json({ kind: 'text', format: analyzeFormat(text) });
}, { perMinute: 20 });

export const config: Config = { path: '/api/materials', method: ['POST', 'OPTIONS'], rateLimit: rateLimit(20) };
