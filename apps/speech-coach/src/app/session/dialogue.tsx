import { Stack, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MAX_RECORD_SEC, MODES, getScenario } from '../../core/modes';
import type { AcousticStats, DialogueTurn, TurnRequest } from '../../core/types';
import { currentDraft } from '../../features/coaching/draft';
import { STAGE_LABEL, finishDialogue, type Stage } from '../../features/coaching/pipeline';
import { useRecorder } from '../../features/recording/useRecorder';
import { speak, stopSpeaking } from '../../features/voice/tts';
import { tr } from '../../core/i18n';
import { useUiLang } from '../../features/settings/store';
import { api } from '../../services/api';
import { Badge, Button, P, styles as ui } from '../../ui/components';
import { RecordButton } from '../../ui/RecordButton';
import { colors, radius, scoreColor, space } from '../../ui/theme';

type Phase = 'asking' | 'ready' | 'recording' | 'thinking' | 'done' | 'reporting' | 'error';

export default function DialogueSession() {
  const L = useUiLang();
  const draft = currentDraft();
  const mode = draft?.mode === 'proof' ? 'proof' : 'interview';
  const m = MODES[mode];
  const sc = getScenario(mode, draft?.scenarioId ?? '');
  const lang = draft?.context.targetLang ?? sc.language;
  const rec = useRecorder();
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [phase, setPhase] = useState<Phase>('asking');
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [demo, setDemo] = useState(false);
  const acoustics = useRef<AcousticStats[]>([]);
  const scroller = useRef<ScrollViewInstance>(null);
  const maxTurns = draft?.maxTurns ?? 5;
  const answered = turns.filter((t) => t.role === 'user').length;

  const send = useCallback(
    async (payload: Pick<TurnRequest, 'audio' | 'text'>, history: DialogueTurn[]) => {
      if (!draft) return;
      setPhase(payload.audio || payload.text ? 'thinking' : 'asking');
      setError(null);
      try {
        const res = await api.turn({ mode, scenarioId: sc.id, context: draft.context, history, maxTurns, ...payload });
        setDemo(res.demo);
        const next: DialogueTurn[] = [...history];
        if (payload.audio || payload.text) {
          next.push({ role: 'user', text: res.userTranscript || payload.text || '(인식되지 않음)', feedback: res.feedback, score: res.turnScore });
        }
        next.push({ role: 'ai', text: res.next.question });
        setTurns(next);
        setPhase(res.done ? 'done' : 'ready');
        speak(res.next.question, lang);
      } catch (e) {
        setError((e as Error).message);
        setPhase('error');
      }
    },
    [draft, mode, sc.id, maxTurns, lang],
  );

  useEffect(() => {
    send({}, []);
    return () => {
      stopSpeaking();
      rec.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
  }, [turns.length, phase]);

  const toggleRecord = async () => {
    if (rec.isRecording) {
      const r = await rec.stop();
      if (!r) return setPhase('ready');
      acoustics.current.push(r.acoustic);
      send({ audio: r.audio }, turns);
    } else {
      stopSpeaking();
      await rec.start();
      setPhase('recording');
    }
  };

  useEffect(() => {
    if (rec.isRecording && rec.elapsedSec >= MAX_RECORD_SEC) toggleRecord();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsedSec]);

  const sendTyped = () => {
    if (!typed.trim()) return;
    const t = typed.trim();
    setTyped('');
    setTyping(false);
    send({ text: t }, turns);
  };

  const makeReport = async () => {
    if (!draft) return;
    stopSpeaking();
    setPhase('reporting');
    try {
      const record = await finishDialogue(draft, turns, acoustics.current, setStage);
      router.replace({ pathname: '/report/[id]', params: { id: record.id } });
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    }
  };

  if (!draft) {
    return (
      <SafeAreaView style={ui.screen}>
        <View style={{ padding: space(6), gap: space(4) }}>
          <P>세션 정보가 없어요. 처음 화면에서 다시 시작해 주세요.</P>
          <Button title="처음으로" onPress={() => router.replace('/')} />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'reporting') {
    return (
      <SafeAreaView style={[ui.screen, { alignItems: 'center', justifyContent: 'center', gap: space(4) }]}>
        <ActivityIndicator size="large" color={m.color} />
        <Text style={ui.h2}>{stage ? STAGE_LABEL[stage] : tr(L, 'report')}</Text>
      </SafeAreaView>
    );
  }

  const lastAi = [...turns].reverse().find((t) => t.role === 'ai');

  return (
    <SafeAreaView style={ui.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: `${m.emoji} ${sc.label}` }} />
      <View style={s.progressRow}>
        <Text style={ui.small}>
          질문 {Math.min(answered + (phase === 'done' ? 0 : 1), maxTurns)} / {maxTurns}
        </Text>
        {demo ? <Badge label="데모 응답" color={colors.warn} /> : null}
      </View>
      <ScrollView ref={scroller} contentContainerStyle={s.chat}>
        {turns.map((t, i) =>
          t.role === 'ai' ? (
            <View key={i} style={[s.bubble, s.ai, { borderColor: m.color }]}>
              <Text style={s.who}>{mode === 'proof' ? tr(L, 'examiner') : tr(L, 'interviewer')}</Text>
              <Text style={ui.p}>{t.text}</Text>
              <Pressable onPress={() => speak(t.text, lang)}>
                <Text style={s.replay}>{tr(L, 'replay')}</Text>
              </Pressable>
            </View>
          ) : (
            <View key={i} style={[s.bubble, s.user]}>
              <Text style={s.who}>{tr(L, 'me')}</Text>
              <Text style={ui.p}>{t.text}</Text>
              {t.feedback ? (
                <View style={s.feedback}>
                  <Text style={[ui.small, { color: colors.text }]}>{t.feedback}</Text>
                  {t.score ? <Text style={[s.turnScore, { color: scoreColor(t.score) }]}>{t.score}</Text> : null}
                </View>
              ) : null}
            </View>
          ),
        )}
        {(phase === 'asking' || phase === 'thinking') && (
          <View style={[s.bubble, s.ai, { borderColor: colors.border, flexDirection: 'row', gap: 8, alignItems: 'center' }]}>
            <ActivityIndicator color={m.color} />
            <Text style={ui.small}>{phase === 'asking' ? tr(L, 'preparing') : tr(L, 'thinking')}</Text>
          </View>
        )}
        {error ? (
          <View style={[s.bubble, { borderColor: colors.bad, borderWidth: 1 }]}>
            <P>{error}</P>
            <Button title="다시 시도" variant="ghost" onPress={() => (turns.length ? setPhase('ready') : send({}, []))} />
          </View>
        ) : null}
      </ScrollView>

      <View style={s.dock}>
        {phase === 'done' ? (
          <Button title="종합 리포트 받기" color={m.color} onPress={makeReport} />
        ) : typing ? (
          <View style={{ gap: space(2) }}>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              placeholder="답변을 입력하세요 (말하기 연습에는 음성 답변을 권장해요)"
              placeholderTextColor={colors.faint}
              multiline
              style={s.input}
            />
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <View style={{ flex: 1 }}>
                <Button title="취소" variant="ghost" onPress={() => setTyping(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="보내기" color={m.color} onPress={sendTyped} />
              </View>
            </View>
          </View>
        ) : (
          <>
            <RecordButton
              recording={rec.isRecording}
              level={rec.level}
              disabled={!(phase === 'ready' || phase === 'recording' || phase === 'error') || !lastAi}
              onPress={toggleRecord}
              color={m.color}
              label={rec.isRecording ? `${rec.elapsedSec}초 · 답변이 끝나면 누르세요` : '눌러서 음성으로 답하기'}
            />
            {rec.error ? <Text style={[ui.small, { color: colors.bad, textAlign: 'center' }]}>{rec.error}</Text> : null}
            {!rec.isRecording && (
              <View style={s.links}>
                <Pressable onPress={() => setTyping(true)} disabled={phase !== 'ready'}>
                  <Text style={s.link}>{tr(L, 'typeAnswer')}</Text>
                </Pressable>
                {answered > 0 && (
                  <Pressable onPress={makeReport}>
                    <Text style={s.link}>{tr(L, 'finish')}</Text>
                  </Pressable>
                )}
              </View>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(4), paddingVertical: space(2), maxWidth: 640, width: '100%', alignSelf: 'center' },
  chat: { padding: space(4), gap: space(3), maxWidth: 640, width: '100%', alignSelf: 'center' },
  bubble: { borderRadius: radius.md, padding: space(3), gap: 4, maxWidth: '92%' },
  ai: { backgroundColor: colors.surface, borderWidth: 1, alignSelf: 'flex-start' },
  user: { backgroundColor: colors.surface2, alignSelf: 'flex-end' },
  who: { color: colors.faint, fontSize: 11.5, fontWeight: '700' },
  replay: { color: colors.accent2, fontSize: 12.5, marginTop: 4 },
  feedback: { marginTop: 6, padding: space(2), borderRadius: radius.sm, backgroundColor: colors.bg, flexDirection: 'row', gap: 8, alignItems: 'center' },
  turnScore: { fontWeight: '800', fontSize: 16, marginLeft: 'auto' },
  dock: { borderTopWidth: 1, borderTopColor: colors.border, padding: space(3), backgroundColor: colors.bg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  links: { flexDirection: 'row', justifyContent: 'space-around', marginTop: space(1) },
  link: { color: colors.accent2, fontWeight: '600', padding: space(2) },
  input: { backgroundColor: colors.surface2, color: colors.text, borderRadius: radius.sm, padding: space(3), minHeight: 80, fontSize: 15, textAlignVertical: 'top' },
});
