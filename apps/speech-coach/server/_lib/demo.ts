import { MODES, getScenario } from '../../src/core/modes';
import type { CoachRequest, TurnRequest } from '../../src/core/types';

/**
 * 데모 모드: AI 키가 없을 때도 앱 전체 흐름을 체험할 수 있도록
 * 결정론적인 응답을 돌려줍니다. 모든 응답에 demo:true 가 붙고 앱에 '데모' 배지가 표시됩니다.
 */

export const DEMO_TRANSCRIPT =
  '(데모 전사) 음 안녕하세요. 오늘은 제가 만든 서비스에 대해 말씀드리겠습니다. 어 이 서비스는 사용자가 말로 설명하면 AI가 분석해서 코칭을 해 주는 앱인데요. 사실 약간 처음에는 그 그 녹음 기능부터 만들었습니다. 핵심은 한 번에 하나씩 고치게 하는 것 같아요.';

export function demoTranscript(mode: string) {
  if (mode === 'conversation') {
    return {
      language: 'ko',
      segments: [
        { speaker: '화자 A', text: '(데모) 이번 주 진행 상황 어때요?' },
        { speaker: '화자 B', text: '음 API는 끝났는데 테스트가 좀 밀렸어요.' },
        { speaker: '화자 A', text: '그렇군요. 테스트는 금요일까지 가능할까요? 제가 도울 부분이 있을까요?' },
        { speaker: '화자 B', text: '리뷰만 빨리 봐 주시면 될 것 같아요.' },
      ],
    };
  }
  return { language: 'ko', segments: [{ speaker: '나', text: DEMO_TRANSCRIPT }] };
}

export function demoReport(req: CoachRequest) {
  const m = MODES[req.mode];
  const filler = req.metrics.topFillers[0]?.word ?? '음';
  return {
    headline: '(데모) 첫 문장에서 주제를 분명히 밝힌 점이 좋았어요.',
    scores: m.rubric.map((r, i) => ({ key: r.key, score: 62 + ((i * 7) % 20), comment: `(데모) ${r.label}에 대한 예시 코멘트입니다.` })),
    strengths: ['주제를 첫 문장에서 소개했어요.', '자신의 경험을 예로 들었어요.'],
    topFix: {
      title: `"${filler}" 대신 쉬기`,
      why: `1분에 ${req.metrics.fillersPerMin}회 군말이 나와 핵심이 흐려졌어요.`,
      how: '생각이 필요할 때 소리를 내지 말고 입을 다문 채 1초 쉬어 보세요.',
      example: '이 서비스의 핵심은, (쉼) 한 번에 하나씩 고치게 하는 것입니다.',
    },
    rewrite: { before: '핵심은 한 번에 하나씩 고치게 하는 것 같아요.', after: '핵심은 한 번에 하나씩 고치게 하는 것입니다.' },
    drills: ['같은 내용을 30초 안에 다시 말하기', '"것 같아요" 없이 1분 말하기'],
    nextGoal: '군말을 1분에 2회 이하로 줄이기',
    understanding:
      req.mode === 'proof'
        ? { level: 'working', verifiedPoints: ['(데모) 서비스의 목적을 설명함'], gaps: ['(데모) 기술 선택 이유 설명 부족'], ownershipSignal: 'medium', ownershipReason: '(데모) 자기 경험을 언급했지만 세부 근거가 부족해요.' }
        : undefined,
    conversation:
      req.mode === 'conversation'
        ? { balance: '(데모) 화자 A가 질문으로 대화를 이끌었어요.', listening: '(데모) "제가 도울 부분이 있을까요?"가 좋은 지원 표현이에요.', pivotalMoment: '(데모) 금요일 기한을 확인한 순간' }
        : undefined,
  };
}

const DEMO_QUESTIONS: Record<string, string[]> = {
  proof: ['이 내용을 한 문장으로 요약하면 무엇인가요?', '그 방식을 선택한 이유는 무엇인가요? 다른 방법과 비교해 주세요.', '이 접근의 가장 큰 한계는 무엇이라고 보시나요?', '처음 듣는 사람에게 예시를 들어 설명해 주세요.', '만약 조건이 바뀐다면 결론도 달라질까요?'],
  interview: ['간단히 자기소개와 지원 동기를 말씀해 주세요.', '가장 어려웠던 프로젝트와 본인의 역할은 무엇이었나요?', '그 결과를 수치로 말씀해 주실 수 있나요?', '팀과 의견이 달랐던 경험이 있나요?', '입사 후 첫 3개월 동안 무엇을 하고 싶으신가요?'],
};

export function demoTurn(req: TurnRequest) {
  const qs = DEMO_QUESTIONS[req.mode] ?? DEMO_QUESTIONS.interview;
  const answered = req.history.filter((t) => t.role === 'user').length + (req.audio || req.text ? 1 : 0);
  const sc = getScenario(req.mode, req.scenarioId);
  const done = answered >= req.maxTurns;
  return {
    userTranscript: req.text || (req.audio ? '(데모 전사) 음 제 생각에는 사용자가 직접 말해 보는 경험이 가장 중요하다고 생각합니다.' : ''),
    feedback: answered === 0 ? '' : '(데모) 결론을 먼저 말한 점이 좋아요. 다음엔 구체적인 숫자를 하나 넣어 보세요.',
    turnScore: answered === 0 ? 0 : 70,
    next: done
      ? { question: `(데모) 수고하셨습니다. ${sc.label} 연습이 끝났어요. 리포트를 확인해 보세요.`, intent: '마무리', kind: 'closing' }
      : { question: `(데모) ${qs[answered % qs.length]}`, intent: answered === 0 ? '도입' : '꼬리 질문', kind: answered === 0 ? 'opening' : 'follow_up' },
    done,
  };
}
