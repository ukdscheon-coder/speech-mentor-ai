import type { Interaction, ModeId } from './types';

export interface Scenario {
  id: string;
  label: string;
  /** AI가 맡는 역할 (양방향) 또는 청중 (단방향) */
  persona: string;
  /** 평가할 때 특히 보는 것 */
  focus: string[];
  language: 'ko' | 'en';
}

export interface ModeDef {
  id: ModeId;
  interaction: Interaction;
  title: string;
  subtitle: string;
  emoji: string;
  color: string;
  /** 입력 화면에서 받는 자료 */
  materialLabel?: string;
  materialPlaceholder?: string;
  topicPlaceholder: string;
  scenarios: Scenario[];
  /** 리포트 평가 축 (prompts 와 metrics 문서가 같은 키를 씁니다) */
  rubric: { key: string; label: string }[];
}

export const MODES: Record<ModeId, ModeDef> = {
  proof: {
    id: 'proof',
    interaction: 'dialogue',
    title: '설명으로 증명',
    subtitle: '내가 쓴 글·아는 지식을 말로 설명하고 AI 검증관의 질문에 답해요',
    emoji: '🧠',
    color: '#6B4E9B',
    materialLabel: '내가 쓴 글 / 설명할 내용 (선택)',
    materialPlaceholder: '보고서, 과제, 코드 설명, 논문 요약 등을 붙여넣으면 그 내용을 기준으로 질문해요.',
    topicPlaceholder: '예: 내가 쓴 RAG 시스템 설계 보고서',
    scenarios: [
      { id: 'authorship', label: '작성자 검증', persona: '글의 실제 작성자인지 확인하려는 꼼꼼한 심사위원', focus: ['작성 의도와 선택 이유', '세부 근거', '대안과 한계'], language: 'ko' },
      { id: 'concept', label: '개념 이해 검증', persona: '개념을 정말 이해했는지 확인하는 교수', focus: ['정의를 자기 말로', '예시', '반례·경계 조건'], language: 'ko' },
      { id: 'feynman', label: '쉽게 설명하기', persona: '배경지식이 없는 호기심 많은 중학생', focus: ['전문용어 없이 설명', '비유', '핵심 한 문장'], language: 'ko' },
      { id: 'thesis', label: '논문·프로젝트 디펜스', persona: '날카로운 디펜스 심사위원', focus: ['연구 질문', '방법 선택 근거', '결과 해석과 한계'], language: 'ko' },
    ],
    rubric: [
      { key: 'accuracy', label: '정확성' },
      { key: 'depth', label: '이해 깊이' },
      { key: 'ownership', label: '자기 언어' },
      { key: 'structure', label: '논리 구조' },
      { key: 'delivery', label: '전달력' },
    ],
  },
  interview: {
    id: 'interview',
    interaction: 'dialogue',
    title: '양방향 인터뷰',
    subtitle: 'AI 면접관이 질문하고, 답변을 듣고 꼬리 질문을 이어가요',
    emoji: '🎙️',
    color: '#3B5B8C',
    materialLabel: '지원 직무 / 이력 요약 (선택)',
    materialPlaceholder: '예: 백엔드 개발자 3년차, 결제 시스템 구축 경험',
    topicPlaceholder: '예: 핀테크 회사 백엔드 개발자',
    scenarios: [
      { id: 'job', label: '취업 면접', persona: '경력 많은 실무 면접관', focus: ['STAR 구조', '구체적 수치', '직무 적합성'], language: 'ko' },
      { id: 'tech', label: '기술 면접', persona: '깊이 파고드는 시니어 엔지니어', focus: ['원리 설명', '트레이드오프', '경험 기반 근거'], language: 'ko' },
      { id: 'admission', label: '입시·대학원 면접', persona: '학업 계획을 묻는 교수', focus: ['동기', '전공 이해', '계획의 구체성'], language: 'ko' },
      { id: 'pitch', label: '투자 피치 Q&A', persona: '냉정한 벤처캐피털 파트너', focus: ['문제와 시장', '수익 모델', '리스크 대응'], language: 'ko' },
      { id: 'english', label: 'English Interview', persona: 'a friendly but rigorous hiring manager (speak English)', focus: ['clarity', 'grammar & fluency', 'concrete examples'], language: 'en' },
    ],
    rubric: [
      { key: 'relevance', label: '질문 적합성' },
      { key: 'evidence', label: '구체적 근거' },
      { key: 'structure', label: '답변 구조' },
      { key: 'confidence', label: '자신감' },
      { key: 'delivery', label: '전달력' },
    ],
  },
  presentation: {
    id: 'presentation',
    interaction: 'monologue',
    title: '발표 코칭',
    subtitle: '발표·설명을 녹음하면 속도·군말·쉼·구조를 분석해 코칭해요',
    emoji: '📢',
    color: '#2F6B5A',
    materialLabel: '대본 / 핵심 메시지 (선택)',
    materialPlaceholder: '대본이 있으면 붙여넣으세요. 대본 대비 빠진 내용도 알려드려요.',
    topicPlaceholder: '예: 3분 신제품 소개',
    scenarios: [
      { id: 'business', label: '업무 발표', persona: '바쁜 임원 청중', focus: ['결론 먼저', '숫자와 근거', '시간 관리'], language: 'ko' },
      { id: 'elevator', label: '1분 엘리베이터 피치', persona: '처음 만난 잠재 고객', focus: ['핵심 한 문장', '흥미 유발', '다음 행동 제안'], language: 'ko' },
      { id: 'lecture', label: '강의·설명', persona: '처음 배우는 학생들', focus: ['단계적 설명', '예시', '요약'], language: 'ko' },
      { id: 'speech', label: '스피치·건배사', persona: '행사 참석자', focus: ['감정 전달', '이야기 구조', '마무리 임팩트'], language: 'ko' },
      { id: 'english', label: 'English Presentation', persona: 'an international audience', focus: ['clarity', 'pace', 'signposting'], language: 'en' },
    ],
    rubric: [
      { key: 'message', label: '핵심 메시지' },
      { key: 'structure', label: '구조' },
      { key: 'clarity', label: '명료성' },
      { key: 'engagement', label: '청중 몰입' },
      { key: 'delivery', label: '전달력' },
    ],
  },
  conversation: {
    id: 'conversation',
    interaction: 'monologue',
    title: '대화 분석',
    subtitle: '회의·상담·통화 같은 실제 대화를 듣고 화자별로 분석해요',
    emoji: '💬',
    color: '#A9643B',
    materialLabel: '대화 목적 (선택)',
    materialPlaceholder: '예: 팀원과 1:1 피드백 미팅 / 고객 상담 / 협상',
    topicPlaceholder: '예: 주간 1:1 미팅',
    scenarios: [
      { id: 'meeting', label: '회의·1:1', persona: '퍼실리테이션 코치', focus: ['발언 균형', '질문의 질', '합의와 다음 행동'], language: 'ko' },
      { id: 'counsel', label: '상담·코칭', persona: '상담 슈퍼바이저', focus: ['경청과 공감', '열린 질문', '요약·반영'], language: 'ko' },
      { id: 'sales', label: '영업·협상', persona: '협상 전문가', focus: ['니즈 파악 질문', '이의 처리', '클로징'], language: 'ko' },
      { id: 'daily', label: '일상 대화', persona: '커뮤니케이션 코치', focus: ['상호작용', '공감 표현', '끼어들기'], language: 'ko' },
    ],
    rubric: [
      { key: 'balance', label: '발언 균형' },
      { key: 'listening', label: '경청·공감' },
      { key: 'questions', label: '질문의 질' },
      { key: 'clarity', label: '명료성' },
      { key: 'outcome', label: '대화 성과' },
    ],
  },
};

export const MODE_ORDER: ModeId[] = ['proof', 'interview', 'presentation', 'conversation'];

export function getScenario(mode: ModeId, scenarioId: string): Scenario {
  const m = MODES[mode];
  return m.scenarios.find((s) => s.id === scenarioId) ?? m.scenarios[0];
}

export function isModeId(v: unknown): v is ModeId {
  return typeof v === 'string' && v in MODES;
}

/** 양방향 세션 기본 질문 수 */
export const DEFAULT_MAX_TURNS = 5;
/** 한 번 녹음 최대 길이 (서버 6MB 요청 한도 안에 들어오도록) */
export const MAX_RECORD_SEC = 300;
