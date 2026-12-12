import { LANGUAGES, type LangCode } from '../../src/core/languages';

/**
 * 서버 음성 합성 (Google Cloud Chirp 3: HD).
 * - 켜는 조건: ALLOW_PAID_AI=true 이고 GOOGLE_TTS_API_KEY 가 있을 때만.
 * - 키는 x-goog-api-key 헤더로 보내고 URL·로그에 남기지 않습니다.
 * - 무료 구간(월 100만 자) 뒤에는 과금되므로 문장 길이를 500자로 제한합니다.
 */
export const TTS_MAX_CHARS = 500;
export type Gender = 'female' | 'male';

export function ttsAvailable(): boolean {
  return process.env.ALLOW_PAID_AI === 'true' && Boolean(process.env.GOOGLE_TTS_API_KEY);
}

export function voiceFor(lang: LangCode, gender: Gender): string {
  return gender === 'male' ? LANGUAGES[lang].voiceMale : LANGUAGES[lang].voice;
}

export function synthesisBody(text: string, lang: LangCode, gender: Gender) {
  return {
    input: { text },
    voice: { languageCode: LANGUAGES[lang].ttsLocale, name: voiceFor(lang, gender) },
    // 학습자용: 조금 천천히, 쉼표와 문장 끝을 분명하게
    audioConfig: { audioEncoding: 'MP3', speakingRate: 0.92 },
  };
}

export async function synthesize(text: string, lang: LangCode, gender: Gender) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) throw new Error('tts key missing');
  const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(synthesisBody(text, lang, gender)),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`tts 응답 오류 ${r.status}`);
  const j = (await r.json()) as { audioContent?: string };
  if (!j.audioContent) throw new Error('tts 응답이 비어 있음');
  return { audio: j.audioContent, mime: 'audio/mpeg', voice: voiceFor(lang, gender) };
}
