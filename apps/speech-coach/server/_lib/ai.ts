import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AudioPayload } from '../../src/core/types';

/**
 * AI 제공자 어댑터 (여러 저장소의 공급자 설계를 통합).
 *
 * 공급자 선택: LLM_PROVIDER = gemini (기본) | openai | anthropic | grok
 * - 비용 가드: ALLOW_PAID_AI 가 'true' 가 아니면 외부 AI를 호출하지 않고 데모 응답을 씁니다 (speech-mentor-ai 방식).
 * - 음성(오디오) 입력은 Gemini 만 지원합니다. 다른 공급자로 설정해도 음성 호출은 GEMINI_API_KEY 가 있을 때 Gemini 로 보냅니다.
 * - 키는 환경변수에만 둡니다. 오류 메시지에 키나 응답 본문을 넣지 않습니다.
 */

export type Provider = 'gemini' | 'openai' | 'anthropic' | 'grok';

const DEFAULTS: Record<Provider, string> = {
  gemini: 'gemini-3.8-flash',
  openai: 'gpt-5.4-mini',
  anthropic: 'claude-haiku-5-5',
  grok: 'grok-4', // 모델명은 배포 전 xAI 문서에서 확인하고 GROK_MODEL 로 덮어쓰세요
};

export function provider(): Provider {
  const p = (process.env.LLM_PROVIDER ?? 'gemini').trim().toLowerCase();
  return (['gemini', 'openai', 'anthropic', 'grok'].includes(p) ? p : 'gemini') as Provider;
}

export function paidAiEnabled(): boolean {
  return process.env.ALLOW_PAID_AI === 'true';
}

function hasKey(p: Provider): boolean {
  switch (p) {
    case 'gemini': return Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
    case 'openai': return Boolean(process.env.OPENAI_API_KEY);
    case 'anthropic': return Boolean(process.env.ANTHROPIC_API_KEY);
    case 'grok': return Boolean(process.env.XAI_API_KEY);
  }
}

/** 외부 AI 호출이 가능한지 (비용 허용 + 선택된 공급자 키 존재) */
export function aiAvailable(): boolean {
  return paidAiEnabled() && hasKey(provider());
}

export function modelName(): string {
  const p = provider();
  const env: Record<Provider, string | undefined> = {
    gemini: process.env.GEMINI_MODEL,
    openai: process.env.OPENAI_MODEL,
    anthropic: process.env.ANTHROPIC_MODEL,
    grok: process.env.GROK_MODEL,
  };
  return `${p}:${env[p] ?? DEFAULTS[p]}`;
}

export interface GenOptions {
  system: string;
  prompt: string;
  audio?: AudioPayload;
  schema: Record<string, unknown>;
  temperature?: number;
  /** 지연 시간이 중요한 호출(대화 턴)은 'low' */
  thinking?: 'low' | 'default';
  timeoutMs?: number;
}

export async function generateJson<T>(opts: GenOptions): Promise<{ data: T; model: string }> {
  if (!paidAiEnabled()) throw new Error('AI 기능이 꺼져 있어요. 데모 모드를 이용해 주세요.');
  // 음성 입력은 Gemini 만 받으므로 필요하면 Gemini 로 우회
  if (opts.audio && provider() !== 'gemini') {
    if (!hasKey('gemini')) throw new Error('음성 분석에는 GEMINI_API_KEY 가 필요합니다.');
    return geminiJson<T>(opts);
  }
  switch (provider()) {
    case 'openai': return openAiCompatJson<T>(opts, 'openai', 'https://api.openai.com/v1', process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL ?? DEFAULTS.openai);
    case 'grok': return openAiCompatJson<T>(opts, 'grok', 'https://api.x.ai/v1', process.env.XAI_API_KEY, process.env.GROK_MODEL ?? DEFAULTS.grok);
    case 'anthropic': return anthropicJson<T>(opts);
    default: return geminiJson<T>(opts);
  }
}

// ---------- Gemini (기본, 음성 입력 지원) ----------
let client: GoogleGenAI | null = null;
function ai(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({});
  return client;
}
const GEMINI_MODELS = [process.env.GEMINI_MODEL, DEFAULTS.gemini, 'gemini-flash-latest'].filter(Boolean) as string[];

async function geminiJson<T>(opts: GenOptions): Promise<{ data: T; model: string }> {
  const parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [];
  if (opts.audio) parts.push({ inlineData: { mimeType: normalizeMime(opts.audio.mimeType), data: opts.audio.base64 } });
  parts.push({ text: opts.prompt });

  let lastErr: unknown;
  for (const model of GEMINI_MODELS) {
    for (const useThinking of opts.thinking === 'low' ? [true, false] : [false]) {
      try {
        const res = await ai().models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: opts.system,
            responseMimeType: 'application/json',
            responseJsonSchema: opts.schema,
            temperature: opts.temperature ?? 0.4,
            abortSignal: AbortSignal.timeout(opts.timeoutMs ?? 50_000),
            ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        });
        return { data: parseJsonText<T>(res.text ?? ''), model: `gemini:${model}` };
      } catch (e) {
        lastErr = e;
        const msg = e instanceof Error ? e.message : String(e);
        console.warn(`[ai] gemini ${model}${useThinking ? ' (thinking=low)' : ''} 실패: ${msg.slice(0, 200)}`);
        if (/abort|timeout/i.test(msg)) break;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('AI 호출 실패');
}

// ---------- OpenAI / Grok (OpenAI 호환 Chat Completions, JSON 모드) ----------
async function openAiCompatJson<T>(opts: GenOptions, name: string, baseUrl: string, key: string | undefined, model: string) {
  if (!key) throw new Error(`${name} 키가 설정되지 않았어요.`);
  const r = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: opts.temperature ?? 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `${opts.system}\n\n반드시 JSON 객체 하나만 출력하세요. 스키마: ${JSON.stringify(opts.schema)}` },
        { role: 'user', content: opts.prompt },
      ],
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 50_000),
  });
  if (!r.ok) throw new Error(`${name} 응답 오류 ${r.status}`);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return { data: parseJsonText<T>(j.choices?.[0]?.message?.content ?? ''), model: `${name}:${model}` };
}

// ---------- Anthropic Messages API ----------
async function anthropicJson<T>(opts: GenOptions) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('anthropic 키가 설정되지 않았어요.');
  const model = process.env.ANTHROPIC_MODEL ?? DEFAULTS.anthropic;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: opts.temperature ?? 0.4,
      system: `${opts.system}\n\n반드시 JSON 객체 하나만 출력하세요. 스키마: ${JSON.stringify(opts.schema)}`,
      messages: [{ role: 'user', content: opts.prompt }],
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 50_000),
  });
  if (!r.ok) throw new Error(`anthropic 응답 오류 ${r.status}`);
  const j = (await r.json()) as { content?: { type: string; text?: string }[] };
  const text = (j.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
  return { data: parseJsonText<T>(text), model: `anthropic:${model}` };
}

/** 공급자 응답에서 JSON 객체만 꺼내 파싱 (코드펜스·앞뒤 설명 허용) */
export function parseJsonText<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  return JSON.parse(start >= 0 && end > start ? t.slice(start, end + 1) : t) as T;
}

/** 브라우저/기기별 녹음 MIME 을 Gemini 가 받는 형태로 정리 */
export function normalizeMime(m: string): string {
  const base = (m || '').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'video/mp4') return 'audio/mp4';
  return base || 'audio/webm';
}
