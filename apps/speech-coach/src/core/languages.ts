/**
 * 지원 언어와 언어별 대표 음성. 서버(Node)와 앱(React Native) 양쪽에서 쓰므로 import 없이 순수 데이터만 둡니다.
 *
 * 음성: Google Cloud Text-to-Speech Chirp 3: HD (언어별 자연 음성, 공식 문서 기준 ko-KR·ja-JP·cmn-CN·vi-VN·es-ES·fr-FR·en-US 지원).
 * 음성 이름(Aoede 여성, Charon 남성)은 배포 전에 voices.list 로 각 언어에서 쓸 수 있는지 한 번 확인하세요.
 */
import type { SessionContext } from './types';

export type LangCode = 'ko' | 'en' | 'ja' | 'zh' | 'vi' | 'es' | 'fr';

export interface LangDef {
  code: LangCode;
  /** 언어 자신의 이름 (선택 버튼에 씀) */
  native: string;
  /** 영어 이름 (AI 프롬프트에 씀) */
  english: string;
  ttsLocale: string;
  voice: string;
  voiceMale: string;
}

export const LANG_ORDER: LangCode[] = ['ko', 'en', 'ja', 'zh', 'vi', 'es', 'fr'];

export const LANGUAGES: Record<LangCode, LangDef> = {
  ko: { code: 'ko', native: '한국어', english: 'Korean', ttsLocale: 'ko-KR', voice: 'ko-KR-Chirp3-HD-Aoede', voiceMale: 'ko-KR-Chirp3-HD-Charon' },
  en: { code: 'en', native: 'English', english: 'English', ttsLocale: 'en-US', voice: 'en-US-Chirp3-HD-Aoede', voiceMale: 'en-US-Chirp3-HD-Charon' },
  ja: { code: 'ja', native: '日本語', english: 'Japanese', ttsLocale: 'ja-JP', voice: 'ja-JP-Chirp3-HD-Aoede', voiceMale: 'ja-JP-Chirp3-HD-Charon' },
  zh: { code: 'zh', native: '中文', english: 'Simplified Chinese', ttsLocale: 'cmn-CN', voice: 'cmn-CN-Chirp3-HD-Aoede', voiceMale: 'cmn-CN-Chirp3-HD-Charon' },
  vi: { code: 'vi', native: 'Tiếng Việt', english: 'Vietnamese', ttsLocale: 'vi-VN', voice: 'vi-VN-Chirp3-HD-Aoede', voiceMale: 'vi-VN-Chirp3-HD-Charon' },
  es: { code: 'es', native: 'Español', english: 'Spanish', ttsLocale: 'es-ES', voice: 'es-ES-Chirp3-HD-Aoede', voiceMale: 'es-ES-Chirp3-HD-Charon' },
  fr: { code: 'fr', native: 'Français', english: 'French', ttsLocale: 'fr-FR', voice: 'fr-FR-Chirp3-HD-Aoede', voiceMale: 'fr-FR-Chirp3-HD-Charon' },
};

export function isLangCode(v: unknown): v is LangCode {
  return typeof v === 'string' && (LANG_ORDER as string[]).includes(v);
}

/** 기기 로케일(예: ko-KR, ja, zh-Hans)에서 앱 표시 언어를 고릅니다. 지원하지 않으면 영어. */
export function guessUiLang(locale: string | undefined): LangCode {
  const base = (locale ?? '').toLowerCase().split(/[-_]/)[0];
  return isLangCode(base) ? base : 'en';
}

/** 학습자 연습 규칙: 연습 언어(질문·예문)와 피드백 언어(설명)를 나눠서 지시합니다. 의존성 없는 순수 함수입니다. */
const KOREAN_LEARNER =
  '- 한국어를 배우는 외국인이 연습합니다. 조사(은/는, 이/가, 을/를), 높임말 수준(해요체·합니다체), 어색한 어휘를 우선 짚고, 자연스러운 한국어 문장을 rewrite.after 에 주세요. 어려운 한국어 표현은 feedback 에서 짧은 뜻풀이를 덧붙이세요.';

/** 연습 언어(질문·예문)와 피드백 언어(설명)를 나눠서 지시합니다. */
export function langRules(ctx: SessionContext, scenarioLang: 'ko' | 'en'): string[] {
  const target = LANGUAGES[(ctx.targetLang ?? scenarioLang) as LangCode];
  const feedback = LANGUAGES[(ctx.feedbackLang ?? 'ko') as LangCode];
  const rules = [
    `- 질문(next.question)과 예시 문장(rewrite.after, example)은 ${target.english}로 쓰세요. 질문은 소리 내어 읽히므로 괄호·기호·목록을 쓰지 마세요.`,
    `- 피드백과 설명(feedback, how, nextGoal 등)은 학습자의 모국어인 ${feedback.english}로 쓰세요.`,
    '- 답변을 평가할 때 학습자가 쓴 문장을 그대로 인용하고, 발음이나 억양은 전사문에서 확인할 수 없는 만큼 단정하지 마세요.',
  ];
  if (target.code === 'ko') rules.push(KOREAN_LEARNER);
  return rules;
}

