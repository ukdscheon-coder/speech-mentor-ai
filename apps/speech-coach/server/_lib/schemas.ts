/** Gemini 구조화 출력용 JSON Schema. 응답 형태를 강제해 파싱 실패를 줄입니다. */

export const transcriptSchema = {
  type: 'object',
  properties: {
    language: { type: 'string', enum: ['ko', 'en', 'other'] },
    segments: {
      type: 'array',
      items: {
        type: 'object',
        properties: { speaker: { type: 'string' }, text: { type: 'string' } },
        required: ['speaker', 'text'],
      },
    },
  },
  required: ['language', 'segments'],
};

export function coachSchema(rubricKeys: string[], extra: 'proof' | 'conversation' | null) {
  const props: Record<string, unknown> = {
    headline: { type: 'string', description: '한 문장 총평 (칭찬으로 시작)' },
    scores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', enum: rubricKeys },
          score: { type: 'integer', minimum: 0, maximum: 100 },
          comment: { type: 'string' },
        },
        required: ['key', 'score', 'comment'],
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    topFix: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        why: { type: 'string' },
        how: { type: 'string' },
        example: { type: 'string' },
      },
      required: ['title', 'why', 'how', 'example'],
    },
    rewrite: {
      type: 'object',
      properties: { before: { type: 'string' }, after: { type: 'string' } },
      required: ['before', 'after'],
    },
    drills: { type: 'array', items: { type: 'string' } },
    nextGoal: { type: 'string' },
  };
  const required = ['headline', 'scores', 'strengths', 'topFix', 'rewrite', 'drills', 'nextGoal'];
  if (extra === 'proof') {
    props.understanding = {
      type: 'object',
      properties: {
        level: { type: 'string', enum: ['surface', 'working', 'deep'] },
        verifiedPoints: { type: 'array', items: { type: 'string' } },
        gaps: { type: 'array', items: { type: 'string' } },
        ownershipSignal: { type: 'string', enum: ['low', 'medium', 'high'] },
        ownershipReason: { type: 'string' },
      },
      required: ['level', 'verifiedPoints', 'gaps', 'ownershipSignal', 'ownershipReason'],
    };
    required.push('understanding');
  }
  if (extra === 'conversation') {
    props.conversation = {
      type: 'object',
      properties: {
        balance: { type: 'string' },
        listening: { type: 'string' },
        pivotalMoment: { type: 'string' },
      },
      required: ['balance', 'listening', 'pivotalMoment'],
    };
    required.push('conversation');
  }
  return { type: 'object', properties: props, required };
}

export const turnSchema = {
  type: 'object',
  properties: {
    userTranscript: { type: 'string', description: '사용자 답변 전사 (음성이 없으면 빈 문자열)' },
    feedback: { type: 'string' },
    turnScore: { type: 'integer', minimum: 0, maximum: 100 },
    next: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        intent: { type: 'string' },
        kind: { type: 'string', enum: ['opening', 'follow_up', 'challenge', 'new_topic', 'closing'] },
      },
      required: ['question', 'intent', 'kind'],
    },
    done: { type: 'boolean' },
  },
  required: ['userTranscript', 'feedback', 'turnScore', 'next', 'done'],
};
