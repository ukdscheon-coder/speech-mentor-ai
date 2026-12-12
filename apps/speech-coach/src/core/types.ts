import type { LangCode } from './languages';
/**
 * 앱(클라이언트)과 서버리스 함수가 함께 쓰는 도메인 타입.
 * 이 폴더(src/core)는 React Native / Node 어디에도 의존하지 않는 순수 TS 입니다.
 */

/** 4가지 멘토링 모드 */
export type ModeId = 'presentation' | 'interview' | 'proof' | 'conversation';

/** 단방향(녹음 1회 → 리포트) / 양방향(AI와 턴 주고받기) */
export type Interaction = 'monologue' | 'dialogue';

export interface AudioPayload {
  /** base64 (data: 접두어 없음) */
  base64: string;
  mimeType: string;
}

/** 녹음기에서 측정한 음향 통계 (텍스트로는 알 수 없는 '말하는 방식') */
export interface AcousticStats {
  durationSec: number;
  /** 무음(쉼) 비율 0~1 */
  silenceRatio: number;
  /** 2초 이상 긴 침묵 횟수 */
  longPauses: number;
  /** 평균 음량 0~1 (상대값) */
  avgLevel: number;
  /** 음량 변화 폭(표준편차, 0~1) – 낮으면 단조로운 전달 */
  levelVariation: number;
  /** 측정이 가능했는지 (일부 브라우저/기기는 미지원) */
  measured: boolean;
}

export interface Segment {
  speaker: string;
  text: string;
}

export interface TranscriptResult {
  transcript: string;
  segments: Segment[];
  language: 'ko' | 'en' | 'other';
  demo: boolean;
}

/** 클라이언트에서 결정론적으로 계산하는 지표 (core/metrics.ts) */
export interface SpeechMetrics {
  language: 'ko' | 'en' | 'other';
  /** 분당 말 속도 – 한국어는 음절/분, 영어는 단어/분 */
  rate: number;
  rateUnit: '음절/분' | '단어/분';
  rateBand: 'slow' | 'good' | 'fast' | 'unknown';
  fillerCount: number;
  fillersPerMin: number;
  topFillers: { word: string; count: number }[];
  hedgeCount: number;
  repeatCount: number;
  avgSentenceLen: number;
  longSentenceRatio: number;
  questionCount: number;
  acoustic?: AcousticStats;
  /** 대화 모드 전용 */
  speakers?: SpeakerStat[];
  /** 0~100, 지표만으로 계산한 '전달력' 점수 */
  deliveryScore: number;
}

export interface SpeakerStat {
  speaker: string;
  share: number; // 발화량 비율 0~1
  turns: number;
  questions: number;
  longestTurnChars: number;
}

export interface ScoreItem {
  key: string;
  label: string;
  score: number; // 0~100
  comment: string;
}

/** AI 코칭 리포트 – '한 번에 하나만 고치기' 원칙 */
export interface CoachReport {
  overall: number;
  headline: string;
  scores: ScoreItem[];
  strengths: string[];
  topFix: { title: string; why: string; how: string; example: string };
  /** 사용자의 실제 문장 하나를 더 좋게 고쳐 쓴 예 */
  rewrite?: { before: string; after: string };
  drills: string[];
  nextGoal: string;
  /** 설명으로 증명 모드 전용 */
  understanding?: {
    level: 'surface' | 'working' | 'deep';
    verifiedPoints: string[];
    gaps: string[];
    ownershipSignal: 'low' | 'medium' | 'high';
    ownershipReason: string;
  };
  /** 대화 모드 전용 */
  conversation?: {
    balance: string;
    listening: string;
    pivotalMoment: string;
  };
  demo: boolean;
}

export interface DialogueTurn {
  role: 'ai' | 'user';
  text: string;
  /** user 턴에 대한 한 줄 피드백 */
  feedback?: string;
  score?: number;
}

export interface TurnRequest {
  mode: Extract<ModeId, 'interview' | 'proof'>;
  scenarioId: string;
  context: SessionContext;
  history: DialogueTurn[];
  /** 사용자의 음성 답변 (없으면 text 사용, 둘 다 없으면 첫 질문 요청) */
  audio?: AudioPayload;
  text?: string;
  maxTurns: number;
}

export interface TurnResponse {
  userTranscript: string;
  feedback: string;
  turnScore: number;
  next: { question: string; intent: string; kind: 'opening' | 'follow_up' | 'challenge' | 'new_topic' | 'closing' };
  done: boolean;
  demo: boolean;
}

export interface SessionContext {
  topic?: string;
  /** 발표 대본, 지원 직무, 또는 '내가 쓴 글' 원문 */
  material?: string;
  /** 영어/한국어 연습 언어 (이전 버전 호환용). targetLang 이 있으면 그것을 씁니다. */
  language?: 'ko' | 'en';
  /** 말하는 연습 언어: 질문과 예시 문장이 이 언어로 나옵니다 */
  targetLang?: LangCode;
  /** 피드백 언어: 학습자의 모국어를 권장합니다 */
  feedbackLang?: LangCode;
}

export interface CoachRequest {
  mode: ModeId;
  scenarioId: string;
  context: SessionContext;
  transcript: string;
  segments?: Segment[];
  metrics: SpeechMetrics;
  /** 양방향 세션 전체 기록 */
  turns?: DialogueTurn[];
  /** 이전 세션에서 반복된 약점 – 코치의 '기억' */
  recurringIssues?: string[];
}

export interface SessionRecord {
  id: string;
  createdAt: number;
  mode: ModeId;
  scenarioId: string;
  title: string;
  context: SessionContext;
  transcript: string;
  segments?: Segment[];
  turns?: DialogueTurn[];
  metrics: SpeechMetrics;
  report: CoachReport;
  /** 재도전이면 원본 세션 id */
  retryOf?: string;
}
