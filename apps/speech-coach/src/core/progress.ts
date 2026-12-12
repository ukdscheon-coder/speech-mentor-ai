import type { LangCode } from './languages';
import type { SessionRecord, SpeechMetrics } from './types';

/**
 * 코치의 '기억'. 최근 세션들에서 반복되는 약점을 찾아
 * 다음 세션 시작 시 목표로 제안하고, AI 코치 프롬프트에도 전달합니다.
 */
export interface Issue {
  key: string;
  label: string;
  goal: string;
}

export function metricIssues(m: SpeechMetrics): Issue[] {
  const out: Issue[] = [];
  if (m.rateBand === 'fast') out.push({ key: 'fast', label: '말이 빠름', goal: '핵심 문장 앞에서 1초 쉬고, 분당 속도를 적정 범위로 낮춰 보세요.' });
  if (m.rateBand === 'slow') out.push({ key: 'slow', label: '말이 느림', goal: '문장을 짧게 끊고 리듬감 있게 말해 보세요.' });
  if (m.fillersPerMin > 4) out.push({ key: 'filler', label: '군말이 잦음', goal: `"${m.topFillers[0]?.word ?? '음'}" 대신 입을 다물고 쉬는 연습을 해 보세요.` });
  if (m.hedgeCount >= 3) out.push({ key: 'hedge', label: '단정하지 못함', goal: '"~것 같아요" 대신 "~입니다"로 끝맺어 보세요.' });
  if (m.longSentenceRatio > 0.3) out.push({ key: 'long', label: '문장이 김', goal: '한 문장에 한 가지 생각만 담아 보세요.' });
  if (m.acoustic?.measured && m.acoustic.levelVariation < 0.04 && m.acoustic.durationSec > 15)
    out.push({ key: 'monotone', label: '단조로운 톤', goal: '핵심 단어에서 목소리를 조금 더 크게 강조해 보세요.' });
  if (m.acoustic?.measured && m.acoustic.longPauses >= 3) out.push({ key: 'pause', label: '긴 침묵', goal: '답이 막히면 "정리해서 말씀드리면"처럼 연결 문장을 써 보세요.' });
  return out;
}

/** 최근 N개 세션 중 2번 이상 나온 약점 */
export function recurringIssues(history: SessionRecord[], window = 5): Issue[] {
  const recent = [...history].sort((a, b) => b.createdAt - a.createdAt).slice(0, window);
  const counter = new Map<string, { issue: Issue; n: number }>();
  for (const s of recent) {
    for (const i of metricIssues(s.metrics)) {
      const c = counter.get(i.key) ?? { issue: i, n: 0 };
      c.n++;
      counter.set(i.key, c);
    }
  }
  return [...counter.values()].filter((c) => c.n >= 2).sort((a, b) => b.n - a.n).map((c) => c.issue);
}

type Text = { label: string; goal: string };

/** 화면에 보이는 약점 문구. key는 metricIssues의 key와 같습니다. */
const ISSUE_TEXT: Record<LangCode, Record<string, Text>> = {
  ko: {
    fast: { label: '말이 빠름', goal: '핵심 문장 앞에서 1초 쉬고, 분당 속도를 적정 범위로 낮춰 보세요.' },
    slow: { label: '말이 느림', goal: '문장을 짧게 끊고 리듬감 있게 말해 보세요.' },
    filler: { label: '군말이 잦음', goal: '군말 대신 입을 다물고 짧게 쉬는 연습을 해 보세요.' },
    hedge: { label: '단정하지 못함', goal: '"~것 같아요" 대신 "~입니다"로 끝맺어 보세요.' },
    long: { label: '문장이 김', goal: '한 문장에 한 가지 생각만 담아 보세요.' },
    monotone: { label: '단조로운 톤', goal: '핵심 단어에서 목소리를 조금 더 크게 강조해 보세요.' },
    pause: { label: '긴 침묵', goal: '답이 막히면 "정리해서 말씀드리면"처럼 연결 문장을 써 보세요.' },
  },
  en: {
    fast: { label: 'Speaking too fast', goal: 'Pause for a second before key sentences and slow down to a comfortable pace.' },
    slow: { label: 'Speaking too slowly', goal: 'Break sentences into shorter chunks and keep a steady rhythm.' },
    filler: { label: 'Frequent filler words', goal: 'Replace filler words with a short, silent pause.' },
    hedge: { label: 'Lacks certainty', goal: 'Replace "I think it might be" with a plain statement.' },
    long: { label: 'Long sentences', goal: 'Keep each sentence to one idea.' },
    monotone: { label: 'Flat tone', goal: 'Lift your voice slightly on the key words.' },
    pause: { label: 'Long silences', goal: 'When you get stuck, use a bridge phrase such as "To summarise" to keep going.' },
  },
  ja: {
    fast: { label: '話すのが速い', goal: '重要な文の前で1秒間を置き、速度を適正な範囲に落としましょう。' },
    slow: { label: '話すのが遅い', goal: '文を短く区切り、リズムよく話してみましょう。' },
    filler: { label: 'フィラーが多い', goal: 'フィラーの代わりに、口を閉じて短く間を取る練習をしましょう。' },
    hedge: { label: '断定できていない', goal: '「～と思います」の代わりに「～です」で言い切ってみましょう。' },
    long: { label: '文が長い', goal: '一文には一つの考えだけを入れましょう。' },
    monotone: { label: '単調なトーン', goal: '重要な語で少し声を強めてみましょう。' },
    pause: { label: '長い沈黙', goal: '詰まったら「まとめると」などのつなぎの言葉を使いましょう。' },
  },
  zh: {
    fast: { label: '语速太快', goal: '在关键句子前停顿一秒，把语速放慢到合适的范围。' },
    slow: { label: '语速太慢', goal: '把句子断开得短一些，保持节奏感。' },
    filler: { label: '口头禅较多', goal: '用短暂的停顿代替口头禅。' },
    hedge: { label: '不够确定', goal: '把"我觉得可能"换成明确的陈述。' },
    long: { label: '句子太长', goal: '每句只表达一个意思。' },
    monotone: { label: '语调单调', goal: '在关键词上稍微加重语气。' },
    pause: { label: '停顿过长', goal: '卡住时用"总的来说"之类的过渡语继续。' },
  },
  vi: {
    fast: { label: 'Nói quá nhanh', goal: 'Dừng một giây trước các câu quan trọng và giảm tốc độ xuống mức vừa phải.' },
    slow: { label: 'Nói quá chậm', goal: 'Ngắt câu thành các đoạn ngắn hơn và giữ nhịp đều.' },
    filler: { label: 'Hay dùng từ đệm', goal: 'Thay từ đệm bằng một khoảng lặng ngắn.' },
    hedge: { label: 'Thiếu chắc chắn', goal: 'Thay "em nghĩ có lẽ" bằng một câu khẳng định rõ ràng.' },
    long: { label: 'Câu quá dài', goal: 'Mỗi câu chỉ nên có một ý.' },
    monotone: { label: 'Giọng đều đều', goal: 'Nhấn giọng nhẹ vào các từ then chốt.' },
    pause: { label: 'Im lặng quá lâu', goal: 'Khi bí ý, dùng cụm nối như "Tóm lại" để tiếp tục.' },
  },
  es: {
    fast: { label: 'Hablas muy rápido', goal: 'Haz una pausa de un segundo antes de las frases clave y baja el ritmo a uno cómodo.' },
    slow: { label: 'Hablas muy despacio', goal: 'Divide las frases en partes más cortas y mantén un ritmo constante.' },
    filler: { label: 'Muchas muletillas', goal: 'Sustituye las muletillas por una pausa breve en silencio.' },
    hedge: { label: 'Falta seguridad', goal: 'Cambia "creo que quizá" por una afirmación clara.' },
    long: { label: 'Frases largas', goal: 'Incluye una sola idea en cada frase.' },
    monotone: { label: 'Tono monótono', goal: 'Sube ligeramente la voz en las palabras clave.' },
    pause: { label: 'Silencios largos', goal: 'Si te bloqueas, usa una frase de enlace como "En resumen" para seguir.' },
  },
  fr: {
    fast: { label: 'Parle trop vite', goal: 'Marque une pause d’une seconde avant les phrases clés et ralentis jusqu’à un rythme confortable.' },
    slow: { label: 'Parle trop lentement', goal: 'Coupe les phrases en morceaux plus courts et garde un rythme régulier.' },
    filler: { label: 'Mots parasites fréquents', goal: 'Remplace les mots parasites par une courte pause silencieuse.' },
    hedge: { label: 'Manque d’assurance', goal: 'Remplace « je pense que peut-être » par une affirmation claire.' },
    long: { label: 'Phrases trop longues', goal: 'Ne mets qu’une seule idée par phrase.' },
    monotone: { label: 'Ton monotone', goal: 'Accentue légèrement la voix sur les mots clés.' },
    pause: { label: 'Silences trop longs', goal: 'En cas de blocage, utilise une transition comme « En résumé » pour continuer.' },
  },
};

const GOAL_TEXT: Record<LangCode, { first: string; recurring: (label: string, goal: string) => string; next: (g: string) => string }> = {
  ko: {
    first: '첫 세션이에요. 부담 없이 1분만 말해 보세요. 기준선을 만들어 드릴게요.',
    recurring: (l, g) => `최근 "${l}" 패턴이 반복됐어요. 오늘의 목표: ${g}`,
    next: (g) => `지난 코칭의 다음 목표: ${g}`,
  },
  en: {
    first: "This is your first session. Just talk for a minute, no pressure. I'll use it as your baseline.",
    recurring: (l, g) => `"${l}" has come up in recent sessions. Today's goal: ${g}`,
    next: (g) => `Next goal from your last coaching: ${g}`,
  },
  ja: {
    first: '初めてのセッションです。気軽に1分ほど話してみてください。それを基準にします。',
    recurring: (l, g) => `最近「${l}」が繰り返し見られました。今日の目標：${g}`,
    next: (g) => `前回のコーチングの次の目標：${g}`,
  },
  zh: {
    first: '这是您的第一次练习。放轻松，说一分钟就好，我会以此作为基准。',
    recurring: (l, g) => `最近"${l}"的情况反复出现。今天的目标：${g}`,
    next: (g) => `上次指导的下一个目标：${g}`,
  },
  vi: {
    first: 'Đây là buổi đầu tiên của bạn. Cứ thoải mái nói trong một phút, đó sẽ là mốc xuất phát.',
    recurring: (l, g) => `"${l}" xuất hiện lặp lại gần đây. Mục tiêu hôm nay: ${g}`,
    next: (g) => `Mục tiêu tiếp theo từ buổi hướng dẫn trước: ${g}`,
  },
  es: {
    first: 'Es tu primera sesión. Habla durante un minuto, sin presión. Con eso fijo tu punto de partida.',
    recurring: (l, g) => `"${l}" se ha repetido en las últimas sesiones. Objetivo de hoy: ${g}`,
    next: (g) => `Siguiente objetivo de tu última sesión: ${g}`,
  },
  fr: {
    first: 'C’est votre première séance. Parlez une minute, sans pression : cela servira de point de départ.',
    recurring: (l, g) => `« ${l} » revient dans les dernières séances. Objectif du jour : ${g}`,
    next: (g) => `Objectif suivant de votre dernière séance : ${g}`,
  },
};

export function todaysGoal(history: SessionRecord[], lang: LangCode = 'ko'): string {
  const T = GOAL_TEXT[lang] ?? GOAL_TEXT.en;
  const I = ISSUE_TEXT[lang] ?? ISSUE_TEXT.en;
  const rec = recurringIssues(history);
  if (rec.length) {
    const text = I[rec[0].key] ?? { label: rec[0].label, goal: rec[0].goal };
    return T.recurring(text.label, text.goal);
  }
  const last = [...history].sort((a, b) => b.createdAt - a.createdAt)[0];
  if (last?.report.nextGoal) return T.next(last.report.nextGoal);
  return T.first;
}

export function streakDays(history: SessionRecord[]): number {
  const days = new Set(history.map((s) => new Date(s.createdAt).toDateString()));
  let n = 0;
  const d = new Date();
  while (days.has(d.toDateString())) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
