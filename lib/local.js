import { computeTextMetrics, scoreDelivery, tokenize } from './delivery-metrics.js';
// Demo mode without AI keys: rule-based scenes and coaching in the same shape as the AI output.
// All wording comes from lib/coach-text.js, so the chosen coaching language is used.
import { coachText, envLabel, energyLabel, fill } from './coach-text.js';

export function splitSentences(text) {
  return String(text)
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?。])\s+/))
    .map((s) => s.trim())
    .filter(Boolean);
}

function ruleSegment(s, t) {
  const words = s.split(/\s+/).filter(Boolean);
  const emphasisWords = [
    ...new Set(
      words
        .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
        .filter((w) => w.length >= 4 && s.includes(w))
        .sort((a, b) => b.length - a.length),
    ),
  ].slice(0, 3);

  let gestureCue = t.gesture.default;
  if (/\b(\d+|one|two|three|four|five)\b|세 가지|세 개|\d/i.test(s)) {
    gestureCue = t.gesture.count;
  } else if (/\b(we|us|our|together)\b|우리|함께/i.test(s)) {
    gestureCue = t.gesture.we;
  }

  return {
    text: s,
    emphasisWords,
    gestureCue,
    slideCue: '',
    pauseAfterMs: /[!?]$/.test(s) ? 1500 : 1200,
    intonation: /\?$/.test(s) ? 'up' : 'down',
    phonetics: [],
  };
}

export function buildLocalScenes(text, mentorLang = 'ko-KR') {
  const t = coachText(mentorLang);
  const sentences = splitSentences(text);
  const scenes = [];
  for (let i = 0; i < sentences.length; i += 3) {
    const chunk = sentences.slice(i, i + 3);
    scenes.push({
      badge: `${t.section} ${scenes.length + 1}`,
      title: chunk[0].slice(0, 40),
      mentorBriefing: t.briefing,
      segments: chunk.map((s) => ruleSegment(s, t)),
    });
  }
  return { title: sentences[0] ? sentences[0].slice(0, 60) : t.title, scenes };
}

export function buildLocalCoach(kind, d = {}) {
  const lang = d.mentorLang || 'ko-KR';
  const isKo = /^ko/i.test(lang);
  const spoken = String(kind === 'qa' ? (d.answer || '') : (d.spoken || '')).trim();
  const reference = kind === 'practice' && typeof d.reference === 'string' ? d.reference.trim() : '';
  const durationSec = typeof d.durationSeconds === 'number' && d.durationSeconds > 0.5 ? d.durationSeconds : null;

  if (!spoken) {
    return isKo
      ? '[기본 분석 모드] 인식된 음성이 없어 속도와 표현을 측정하지 못했습니다. 마이크 권한을 확인하고 다시 말씀해 보세요.'
      : '[Basic analysis mode] No speech transcript was detected. Check your microphone and try again.';
  }

  const metrics = computeTextMetrics(spoken, { durationSec, reference });
  const score = scoreDelivery(metrics, { reference });
  const parts = [];

  if (isKo) {
    const paceText = metrics.paceValue !== null
      ? `말 속도는 ${metrics.paceValue} ${metrics.paceUnit}(${metrics.paceStatus === 'fast' ? '다소 빠름' : metrics.paceStatus === 'slow' ? '다소 느림' : '적정'}, 권장 ${metrics.paceRange[0]}~${metrics.paceRange[1]})입니다.`
      : `총 ${metrics.wordCount}단어(${metrics.sentenceCount}문장)를 말씀하셨습니다.`;
    parts.push(paceText);

    if (metrics.matchPercent !== null) {
      if (metrics.matchPercent < 25) {
        parts.push(`원고 일치율이 ${metrics.matchPercent}%로 매우 낮습니다. 현재 선택된 원고와 다른 내용을 말씀하셨거나 음성 인식 언어가 맞지 않을 수 있습니다.`);
      } else if (metrics.matchPercent < 65) {
        parts.push(`원고 일치율은 ${metrics.matchPercent}%입니다. 핵심 문장의 키워드를 놓치지 않도록 구간별로 다시 읽어보세요.`);
      } else {
        parts.push(`원고 일치율이 ${metrics.matchPercent}%로 안정적입니다.`);
      }
    }

    if (metrics.fillerCount > 0) {
      const top = metrics.topFillers.slice(0, 3).map(([w, n]) => `'${w}' ${n}회`).join(', ');
      parts.push(`군말이 ${metrics.fillerCount}회(${top}) 감지되었습니다. 다음 연습에서는 군말 대신 0.5초 짧게 멈춰 보세요.`);
    } else {
      parts.push('불필요한 군말 없이 깔끔하게 발화했습니다.');
    }

    if (metrics.repeatCount > 0) {
      parts.push(`같은 단어 반복(${metrics.repeatedWords.join(', ')})이 ${metrics.repeatCount}회 있습니다. 문장을 짧게 끊어 말하면 반복이 줄어듭니다.`);
    }

    if (!metrics.structure.conclusion && metrics.wordCount >= 12 && kind !== 'practice') {
      parts.push('마지막을 핵심 요약 한 문장으로 마무리하면 설득력이 높아집니다.');
    }
    return parts.join(' ');
  }

  const paceEn = metrics.paceValue !== null
    ? `Pace was ${metrics.paceValue} ${metrics.paceUnit} (${metrics.paceStatus}, target ${metrics.paceRange[0]}-${metrics.paceRange[1]}).`
    : `Recorded ${metrics.wordCount} words across ${metrics.sentenceCount} sentences.`;
  parts.push(paceEn);
  if (metrics.matchPercent !== null) {
    parts.push(metrics.matchPercent < 25
      ? `Script match was only ${metrics.matchPercent}%, suggesting off-script speech or a language mismatch.`
      : `Script match was ${metrics.matchPercent}%.`);
  }
  if (metrics.fillerCount > 0) {
    const top = metrics.topFillers.slice(0, 3).map(([w, n]) => `"${w}" x${n}`).join(', ');
    parts.push(`Detected ${metrics.fillerCount} filler(s) (${top}). Replace fillers with a brief 0.5s pause.`);
  } else {
    parts.push('Clean delivery with no detected filler words.');
  }
  return parts.join(' ');
}

const FOLLOWUPS_KO = {
  knowledge: [
    '방금 설명하신 핵심 원리가 실제로 적용되지 않는 예외 상황이나 한계는 무엇인가요?',
    '이 내용을 비전공자나 처음 듣는 사람에게 30초 비유로 다시 설명한다면 어떻게 말하시겠어요?',
    '왜 다른 대안 대신 이 방식을 선택해야 하는지 근거 한 가지만 더 들어주세요.',
  ],
  interview: [
    '그 과정에서 본인이 직접 내린 가장 어려운 판단은 무엇이었고, 결과를 수치로 어떻게 확인했나요?',
    '만약 지금 다시 같은 상황을 만난다면 어떤 부분을 다르게 접근하시겠어요?',
    '팀원이나 이해관계자와 의견이 달랐을 때 어떻게 설득했는지 구체적으로 말씀해 주세요.',
  ],
  presentation: [
    '청중 입장에서 가장 먼저 나올 반론은 무엇이고, 어떻게 답하시겠어요?',
    '발표 시간이 1분밖에 남지 않았다면 꼭 남겨야 할 핵심 메시지 한 문장은 무엇인가요?',
    '방금 주장을 뒷받침할 구체적인 사례나 수치를 하나만 덧붙여 주세요.',
  ],
  customer: [
    '고객이 여전히 납득하지 못하고 즉시 환불이나 보상을 요구한다면 어떻게 대응하시겠어요?',
    '재발 방지를 위해 고객에게 약속할 수 있는 구체적인 일정과 다음 단계는 무엇인가요?',
  ],
  leadership: [
    '해당 동료가 피드백에 방어적으로 반응한다면 다음 대화는 어떻게 풀어가시겠어요?',
    '팀 전체의 신뢰를 지키면서도 개인의 성장을 돕기 위한 구체적 합의점은 무엇인가요?',
  ],
  everyday: [
    '그 경험에서 가장 기억에 남는 순간을 한 문장으로 요약한다면 무엇인가요?',
    '그 일이 앞으로의 생각이나 행동에 어떤 변화를 줄 것 같나요?',
  ],
};

const FOLLOWUPS_EN = {
  knowledge: [
    'What is one edge case or limitation where this explanation would break down?',
    'How would you explain the core mechanism in 30 seconds to someone outside your field?',
    'Why is this approach better than the most common alternative?',
  ],
  interview: [
    'What specific metric or observable result proved your approach worked?',
    'If you faced the same problem again today, what would you do differently?',
    'How did you handle pushback or trade-offs during that project?',
  ],
  presentation: [
    'What is the toughest objection your audience might raise, and how would you answer it?',
    'If you only had 30 seconds left, what is the single takeaway you want remembered?',
  ],
  customer: [
    'If the customer still insists on an immediate escalation, what is your next concrete step?',
    'What realistic timeline can you commit to without overpromising?',
  ],
  leadership: [
    'How would you respond if your colleague becomes defensive during that conversation?',
    'What measurable behaviour change would you agree on for the next two weeks?',
  ],
  everyday: [
    'What part of that experience stood out most to you, and why?',
    'How might that moment influence what you do next?',
  ],
};

export function buildLocalInteractiveFeedback({ scenario = 'interview', question = '', answer = '', history = [], durationSeconds = null, feedbackLanguage = 'ko' }) {
  const isKo = /^ko/i.test(feedbackLanguage || 'ko');
  const metrics = computeTextMetrics(answer, { durationSec: durationSeconds });
  const score = scoreDelivery(metrics);

  // Keyword relevance between question and answer
  const qTokens = tokenize(question).filter((t) => t.length >= 2);
  const aSet = new Set(tokenize(answer));
  const overlap = qTokens.length ? qTokens.filter((t) => aSet.has(t)).length / qTokens.length : 0.4;
  const wordDepth = Math.min(1, metrics.wordCount / 35);
  const relevance10 = Math.max(2, Math.min(10, Math.round(3 + overlap * 4 + wordDepth * 3)));
  const clarity10 = Math.max(2, Math.min(10, Math.round(score.clarity / 10)));
  const structure10 = Math.max(2, Math.min(10, Math.round(3 + (metrics.structureScore / 100) * 5 + (metrics.sentenceCount >= 2 ? 2 : 0))));
  const grammar10 = Math.max(3, Math.min(10, Math.round(clarity10 * 0.6 + (metrics.avgSentenceWords <= 24 ? 4 : 2))));

  const strengths = [];
  const improvements = [];

  if (isKo) {
    if (metrics.fillerCount === 0) strengths.push('군말 없이 핵심 내용을 또렷하게 전달했습니다.');
    if (metrics.structure.example) strengths.push('구체적인 사례나 근거를 들어 설득력을 높였습니다.');
    if (metrics.structure.transitions) strengths.push('연결어를 사용해 말의 흐름이 논리적으로 이어졌습니다.');
    if (metrics.paceStatus === 'good' && metrics.paceValue) strengths.push(`말 속도(${metrics.paceValue} ${metrics.paceUnit})가 듣기 편한 적정 범위입니다.`);
    if (!strengths.length) strengths.push(`${metrics.wordCount}단어 분량으로 질문에 직접 응답을 시작했습니다.`);

    if (metrics.wordCount < 18) improvements.push('답변이 다소 짧습니다. "핵심 결론 → 구체적 근거/사례 → 마무리" 3문장 구조로 확장해 보세요.');
    if (metrics.fillerCount > 0) {
      const top = metrics.topFillers.slice(0, 3).map(([w, n]) => `'${w}' ${n}회`).join(', ');
      improvements.push(`군말(${top})이 ${metrics.fillerCount}회 나왔습니다. 말이 막힐 때는 군말 대신 0.5초 멈춤을 사용해 보세요.`);
    }
    if (metrics.repeatCount > 0) improvements.push(`연속 반복 표현(${metrics.repeatedWords.join(', ')})을 줄이고 문장을 짧게 끊어 말해보세요.`);
    if (!metrics.structure.example) improvements.push('주장을 뒷받침할 구체적인 사례·수치·경험을 한 문장 추가하면 이해도와 신뢰도가 크게 올라갑니다.');
    if (!metrics.structure.conclusion) improvements.push('마지막 문장에서 "결론적으로 ~입니다"처럼 핵심 메시지를 한 번 더 정리해 주세요.');
    if (metrics.paceStatus === 'fast' && metrics.paceValue) improvements.push(`말 속도가 빠릅니다(${metrics.paceValue} ${metrics.paceUnit}). 핵심 단어 앞에서 잠깐 숨을 고르세요.`);
    if (metrics.paceStatus === 'slow' && metrics.paceValue) improvements.push(`말 속도가 다소 느립니다(${metrics.paceValue} ${metrics.paceUnit}). 문장 사이 공백을 조금 줄여 리듬감을 살려보세요.`);
    if (!improvements.length) improvements.push('구조와 전달이 탄탄합니다. 다음 라운드에서는 예상 반론 한 가지와 구체적 수치를 덧붙여 설득력을 더 높여 보세요.');
  } else {
    if (metrics.fillerCount === 0) strengths.push('Delivered cleanly with no detected filler words.');
    if (metrics.structure.example) strengths.push('Included a concrete example or evidence to support your point.');
    if (metrics.paceStatus === 'good' && metrics.paceValue) strengths.push(`Pace (${metrics.paceValue} ${metrics.paceUnit}) stayed in the comfortable target range.`);
    if (!strengths.length) strengths.push(`Engaged directly with the prompt in ${metrics.wordCount} words.`);

    if (metrics.wordCount < 20) improvements.push('Expand your answer using a 3-part structure: clear claim, concrete example, and concise takeaway.');
    if (metrics.fillerCount > 0) improvements.push(`Detected ${metrics.fillerCount} filler(s). Pause silently for 0.5s instead of using filler words.`);
    if (!metrics.structure.example) improvements.push('Add one concrete example, metric, or specific result to back up your explanation.');
    if (!metrics.structure.conclusion) improvements.push('Close with one crisp summary sentence so the listener remembers your main point.');
  }

  const answerIsKo = metrics.lang === 'ko';
  const pool = (answerIsKo ? FOLLOWUPS_KO[scenario] : FOLLOWUPS_EN[scenario]) || (answerIsKo ? FOLLOWUPS_KO.interview : FOLLOWUPS_EN.interview);
  const nextQuestion = pool[history.length % pool.length];

  const correctedAnswer = answerIsKo
    ? `핵심부터 말씀드리면, ${answer.replace(/\s+/g, ' ').slice(0, 140)}${answer.length > 140 ? '…' : ''} 예를 들어 구체적인 수치나 경험을 덧붙이면 더 설득력 있게 전달됩니다. 정리하면, 이 접근이 가장 효과적인 이유는 명확한 근거가 있기 때문입니다.`
    : `To put the main point first: ${answer.replace(/\s+/g, ' ').slice(0, 140)}${answer.length > 140 ? '...' : ''} Supporting this with one concrete result makes the argument much stronger.`;

  return {
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    correctedAnswer,
    scores: {
      relevance: relevance10,
      clarity: clarity10,
      grammar: grammar10,
      structure: structure10,
    },
    nextQuestion,
    rationale: isKo
      ? `전사 텍스트 기반 지표(단어 ${metrics.wordCount}개, 군말 ${metrics.fillerCount}회, 구조 ${metrics.structureScore}/100)를 바탕으로 분석했습니다.`
      : `Evaluated from transcript metrics (${metrics.wordCount} words, ${metrics.fillerCount} fillers, structure ${metrics.structureScore}/100).`,
    limitations: isKo
      ? '현재 무료 기본 분석 모드(규칙 기반)로 동작 중입니다. 발음·억양은 평가하지 않으며, 서버에서 AI 모드를 활성화하면 심층 맥락 평가가 제공됩니다.'
      : 'Running in free basic rule-based analysis mode. Pronunciation and intonation are not evaluated from text.',
    metrics,
    deliveryScore: score.total,
  };
}

export function buildLocalFollowupReply({ question = '', transcript = '', reference = '', feedbackLanguage = 'ko-KR' }) {
  const isKo = /^ko/i.test(feedbackLanguage || 'ko-KR');
  const m = computeTextMetrics(transcript, { reference });
  if (isKo) {
    const bits = [`질문("${String(question).slice(0, 60)}")에 대해 현재 연습 전사를 기준으로 정리해 드릴게요.`];
    if (m.fillerCount > 0) bits.push(`군말이 ${m.fillerCount}회(${m.topFillers.slice(0, 2).map(([w]) => w).join(', ')}) 나왔으니, 핵심 문장 앞에서 0.5초 멈추는 연습부터 해보세요.`);
    else bits.push('군말은 잘 억제되었으니 문장 길이와 강조에 집중해 보세요.');
    if (m.longestSentence) bits.push(`가장 긴 문장("${m.longestSentence.slice(0, 65)}…")을 두 문장으로 나누어 다시 말해보면 전달력이 바로 좋아집니다.`);
    if (m.matchPercent !== null && m.matchPercent < 60) bits.push(`원고 일치율이 ${m.matchPercent}%이므로 핵심 키워드 3개를 먼저 메모해 두고 다시 15초 재도전해 보세요.`);
    return bits.join(' ');
  }
  return `Based on your transcript (${m.wordCount} words, ${m.fillerCount} fillers), try splitting your longest sentence into two shorter ones and pausing 0.5s before your key takeaway.`;
}

// Demo situations used when no AI key is configured.
export function localScenarios(mentorLang = 'ko-KR') {
  const t = coachText(mentorLang);
  const promptTargets = [
    'Could you give one concrete example of how this would work in practice?',
    '(The audience looks confused and someone is checking their phone.)',
    'We only have two minutes left, so please keep it brief.',
    "Isn't this claim too strong given the limited evidence you presented?",
  ];
  return t.scenarios.map(([kind, setting, promptMentor, responseHint], i) => ({
    kind,
    setting,
    promptTarget: promptTargets[i],
    promptMentor,
    responseHint,
  }));
}
