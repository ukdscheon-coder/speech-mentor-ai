/**
 * 매일 한 문장. 언어마다 10문장을 두고, 날짜로 하나를 고릅니다. 같은 날에는 누구에게나 같은 문장이 나옵니다.
 * 뜻은 영어(en)와 한국어(ko)로 두고, 연습 언어가 한국어가 아니면 한국어 뜻을 보여 줍니다.
 */
import type { LangCode } from './languages';

export interface DailySentence {
  text: string;
  ko?: string;
  en: string;
}

export const DAILY_SENTENCES: Record<LangCode, DailySentence[]> = {
  ko: [
    { text: '오늘 날씨가 참 좋네요.', en: "It's really nice weather today." },
    { text: '천천히 말씀해 주시겠어요?', en: 'Could you speak more slowly, please?' },
    { text: '이거 얼마예요?', en: 'How much is this?' },
    { text: '화장실이 어디에 있어요?', en: 'Where is the restroom?' },
    { text: '저는 한국 음식을 좋아해요.', en: 'I like Korean food.' },
    { text: '내일 시간 괜찮으세요?', en: 'Are you free tomorrow?' },
    { text: '조금 늦을 것 같아요. 미안해요.', en: "I think I'll be a little late. Sorry." },
    { text: '이 근처에 지하철역이 있어요?', en: 'Is there a subway station near here?' },
    { text: '저는 영국에서 왔어요. 만나서 반가워요.', en: "I'm from the UK. Nice to meet you." },
    { text: '한 번 더 말씀해 주실래요?', en: 'Could you say that once more?' },
  ],
  en: [
    { text: 'Could you say that again, please?', ko: '한 번 더 말씀해 주시겠어요?', en: 'Could you say that again, please?' },
    { text: "I'd like to book a table for two.", ko: '두 명 자리를 예약하고 싶어요.', en: "I'd like to book a table for two." },
    { text: "Sorry, I didn't catch that.", ko: '죄송해요, 못 알아들었어요.', en: "Sorry, I didn't catch that." },
    { text: 'How long does it take to get there?', ko: '거기까지 얼마나 걸려요?', en: 'How long does it take to get there?' },
    { text: "I'm looking forward to meeting you.", ko: '만나 뵙기를 기대하고 있어요.', en: "I'm looking forward to meeting you." },
    { text: 'Do you mind if I sit here?', ko: '여기 앉아도 될까요?', en: 'Do you mind if I sit here?' },
    { text: 'Let me think about it for a moment.', ko: '잠깐 생각해 볼게요.', en: 'Let me think about it for a moment.' },
    { text: 'Could you recommend something popular?', ko: '인기 있는 걸 추천해 주실래요?', en: 'Could you recommend something popular?' },
    { text: "I'm afraid I can't make it tomorrow.", ko: '유감스럽지만 내일은 못 갈 것 같아요.', en: "I'm afraid I can't make it tomorrow." },
    { text: 'Thanks for your patience.', ko: '기다려 주셔서 감사해요.', en: 'Thanks for your patience.' },
  ],
  ja: [
    { text: '今日はとても暑いですね。', ko: '오늘 정말 덥네요.', en: "It's really hot today, isn't it?" },
    { text: 'もう一度ゆっくり言っていただけますか。', ko: '한 번 더 천천히 말씀해 주시겠어요?', en: 'Could you say that again, more slowly?' },
    { text: 'これをください。', ko: '이거 주세요.', en: "I'll take this, please." },
    { text: '駅はどこですか。', ko: '역은 어디예요?', en: 'Where is the station?' },
    { text: '明日の予定は空いていますか。', ko: '내일 일정 비어 있어요?', en: 'Are you free tomorrow?' },
    { text: 'お会いできて嬉しいです。', ko: '만나서 반가워요.', en: "It's a pleasure to meet you." },
    { text: '少し考えさせてください。', ko: '조금 생각해 볼게요.', en: 'Please let me think about it a little.' },
    { text: 'おすすめの料理は何ですか。', ko: '추천하는 요리는 뭐예요?', en: 'What do you recommend?' },
    { text: '遅れてすみません。', ko: '늦어서 죄송해요.', en: 'Sorry I am late.' },
    { text: '日本語を勉強しています。', ko: '일본어를 공부하고 있어요.', en: "I'm studying Japanese." },
  ],
  zh: [
    { text: '今天天气真好。', ko: '오늘 날씨가 정말 좋아요.', en: 'The weather is really nice today.' },
    { text: '请再说一遍，好吗？', ko: '다시 한 번 말씀해 주시겠어요?', en: 'Could you say that again, please?' },
    { text: '这个多少钱？', ko: '이거 얼마예요?', en: 'How much is this?' },
    { text: '洗手间在哪里？', ko: '화장실은 어디예요?', en: 'Where is the restroom?' },
    { text: '我想预订两个人的位置。', ko: '두 명 자리를 예약하고 싶어요.', en: "I'd like to reserve a table for two." },
    { text: '不好意思，我来晚了。', ko: '늦어서 죄송해요.', en: 'Sorry, I am late.' },
    { text: '我正在学习中文。', ko: '중국어를 공부하고 있어요.', en: "I'm learning Chinese." },
    { text: '你能推荐一下吗？', ko: '추천 좀 해 주실래요?', en: 'Could you make a recommendation?' },
    { text: '明天你有空吗？', ko: '내일 시간 있어요?', en: 'Are you free tomorrow?' },
    { text: '很高兴认识你。', ko: '만나서 반가워요.', en: 'Nice to meet you.' },
  ],
  vi: [
    { text: 'Hôm nay thời tiết đẹp quá.', ko: '오늘 날씨가 정말 좋네요.', en: 'The weather is lovely today.' },
    { text: 'Bạn có thể nói chậm hơn một chút không?', ko: '조금 천천히 말씀해 주실래요?', en: 'Could you speak a little more slowly?' },
    { text: 'Cái này bao nhiêu tiền?', ko: '이거 얼마예요?', en: 'How much is this?' },
    { text: 'Nhà vệ sinh ở đâu ạ?', ko: '화장실이 어디예요?', en: 'Where is the restroom?' },
    { text: 'Tôi muốn đặt bàn cho hai người.', ko: '두 명 자리를 예약하고 싶어요.', en: "I'd like to book a table for two." },
    { text: 'Xin lỗi, tôi đến muộn.', ko: '늦어서 죄송해요.', en: 'Sorry, I am late.' },
    { text: 'Tôi đang học tiếng Việt.', ko: '베트남어를 공부하고 있어요.', en: "I'm learning Vietnamese." },
    { text: 'Bạn có thể gợi ý món nào không?', ko: '추천할 만한 음식 있어요?', en: 'Could you recommend a dish?' },
    { text: 'Ngày mai bạn có rảnh không?', ko: '내일 시간 되세요?', en: 'Are you free tomorrow?' },
    { text: 'Rất vui được gặp bạn.', ko: '만나서 반가워요.', en: 'Nice to meet you.' },
  ],
  es: [
    { text: 'Hace muy buen tiempo hoy.', ko: '오늘 날씨가 아주 좋아요.', en: 'The weather is really nice today.' },
    { text: '¿Podría repetirlo, por favor?', ko: '다시 한 번 말씀해 주시겠어요?', en: 'Could you repeat that, please?' },
    { text: '¿Cuánto cuesta esto?', ko: '이거 얼마예요?', en: 'How much does this cost?' },
    { text: '¿Dónde está el baño?', ko: '화장실이 어디예요?', en: 'Where is the restroom?' },
    { text: 'Quisiera reservar una mesa para dos.', ko: '두 명 자리를 예약하고 싶어요.', en: "I'd like to book a table for two." },
    { text: 'Lo siento, llego tarde.', ko: '늦어서 미안해요.', en: "Sorry, I'm running late." },
    { text: 'Estoy aprendiendo español.', ko: '스페인어를 배우고 있어요.', en: "I'm learning Spanish." },
    { text: '¿Me recomienda algo típico?', ko: '전통적인 음식을 추천해 주실래요?', en: 'Could you recommend something typical?' },
    { text: '¿Tienes tiempo mañana?', ko: '내일 시간 있어요?', en: 'Do you have time tomorrow?' },
    { text: 'Encantado de conocerte.', ko: '만나서 반가워요.', en: 'Nice to meet you.' },
  ],
  fr: [
    { text: "Il fait très beau aujourd'hui.", ko: '오늘 날씨가 정말 좋아요.', en: 'The weather is lovely today.' },
    { text: 'Pourriez-vous répéter, s’il vous plaît ?', ko: '다시 한 번 말씀해 주시겠어요?', en: 'Could you repeat that, please?' },
    { text: 'Combien ça coûte ?', ko: '이거 얼마예요?', en: 'How much is this?' },
    { text: 'Où sont les toilettes ?', ko: '화장실이 어디예요?', en: 'Where is the restroom?' },
    { text: 'Je voudrais réserver une table pour deux.', ko: '두 명 자리를 예약하고 싶어요.', en: "I'd like to book a table for two." },
    { text: 'Désolé, je suis en retard.', ko: '미안해요, 늦었어요.', en: 'Sorry, I am late.' },
    { text: "J'apprends le français.", ko: '프랑스어를 배우고 있어요.', en: "I'm learning French." },
    { text: 'Vous me conseillez quelque chose ?', ko: '추천해 주실 게 있어요?', en: 'Could you recommend something?' },
    { text: 'Vous êtes libre demain ?', ko: '내일 시간 되세요?', en: 'Are you free tomorrow?' },
    { text: 'Ravi de vous rencontrer.', ko: '만나서 반가워요.', en: 'Nice to meet you.' },
  ],
};

/** 화면에 쓰는 짧은 문구. 연습 언어와 상관없이 화면 언어로 나옵니다. */
export const DAILY_UI: Record<LangCode, { title: string; listen: string; done: string; mark: string }> = {
  ko: { title: '오늘의 한 문장', listen: '듣기', done: '오늘 연습 완료', mark: '오늘 따라 말했어요' },
  en: { title: 'Sentence of the day', listen: 'Listen', done: 'Practised today', mark: 'I practised it today' },
  ja: { title: '今日の一文', listen: '聴く', done: '今日の練習済み', mark: '今日練習しました' },
  zh: { title: '今日一句', listen: '收听', done: '今天已练习', mark: '我今天练习了' },
  vi: { title: 'Câu của hôm nay', listen: 'Nghe', done: 'Đã luyện hôm nay', mark: 'Tôi đã luyện hôm nay' },
  es: { title: 'Frase del día', listen: 'Escuchar', done: 'Practicada hoy', mark: 'La he practicado hoy' },
  fr: { title: 'Phrase du jour', listen: 'Écouter', done: 'Pratiquée aujourd’hui', mark: 'Je l’ai pratiquée aujourd’hui' },
};

/** 로컬 날짜 키 (YYYY-MM-DD). */
export function dateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 오늘의 문장. 날짜가 바뀌면 다음 문장으로 넘어갑니다. */
export function dailySentence(lang: LangCode, date: Date = new Date()): DailySentence {
  const list = DAILY_SENTENCES[lang];
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return list[((dayNumber % list.length) + list.length) % list.length];
}

/** 뜻: 한국어 사용자가 대부분이므로 한국어 뜻을 우선, 연습 언어가 한국어이면 영어 뜻. */
export function meaningFor(s: DailySentence, target: LangCode): string {
  if (target !== 'ko' && s.ko) return s.ko;
  return s.en;
}
