import { Stack, router, useLocalSearchParams } from 'expo-router';
import { tr } from '../../core/i18n';
import { useUiLang } from '../../features/settings/store';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { MAX_RECORD_SEC, MODES, getScenario, isModeId } from '../../core/modes';
import { getDraft } from '../../features/coaching/draft';
import { STAGE_LABEL, runMonologue, type Stage } from '../../features/coaching/pipeline';
import { useRecorder } from '../../features/recording/useRecorder';
import { Button, Card, H2, P, Screen, styles as ui } from '../../ui/components';
import { RecordButton } from '../../ui/RecordButton';
import { colors, space } from '../../ui/theme';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function MonologueSession() {
  const L = useUiLang();
  const params = useLocalSearchParams<{ mode: string }>();
  const mode = isModeId(params.mode) ? params.mode : 'presentation';
  const draft = getDraft(mode);
  const m = MODES[mode];
  const sc = getScenario(mode, draft.scenarioId);
  const rec = useRecorder();
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopping = useRef(false);

  const finish = async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const result = await rec.stop();
      if (!result) return;
      if (result.acoustic.durationSec < 3) throw new Error('3초 이상 말해 주세요.');
      const record = await runMonologue(draft, result, setStage);
      router.replace({ pathname: '/report/[id]', params: { id: record.id } });
    } catch (e) {
      setError((e as Error).message);
      setStage(null);
    } finally {
      stopping.current = false;
    }
  };

  // 최대 길이 도달 시 자동 종료
  useEffect(() => {
    if (rec.isRecording && rec.elapsedSec >= MAX_RECORD_SEC) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsedSec, rec.isRecording]);

  useEffect(() => () => void rec.cancel(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    setError(null);
    if (rec.isRecording) finish();
    else rec.start();
  };

  if (stage) {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) }}>
          <ActivityIndicator size="large" color={m.color} />
          <H2>{STAGE_LABEL[stage]}</H2>
          <P sub>보통 10~30초 걸려요.</P>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: `${m.emoji} ${sc.label}` }} />
      {draft.focus ? (
        <Card accent={colors.warn}>
          <Text style={ui.small}>재도전 집중 포인트</Text>
          <P>{draft.focus}</P>
        </Card>
      ) : null}
      <Card>
        <Text style={ui.small}>주제</Text>
        <P>{draft.context.topic || '자유 주제'}</P>
        <Text style={ui.small}>청중: {sc.persona}</Text>
      </Card>

      <View style={{ alignItems: 'center', marginTop: space(4) }}>
        <Text style={{ color: colors.text, fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmt(rec.elapsedSec)}</Text>
        <RecordButton
          recording={rec.isRecording}
          level={rec.level}
          onPress={toggle}
          color={m.color}
          label={rec.isRecording ? tr(L, 'stopRecord') : mode === 'conversation' ? '눌러서 대화 녹음 시작' : tr(L, 'speakNow')}
        />
        {rec.isRecording && rec.elapsedSec > MAX_RECORD_SEC - 30 ? (
          <Text style={[ui.small, { color: colors.warn }]}>곧 최대 길이(5분)에 도달해요.</Text>
        ) : null}
      </View>

      {(error || rec.error) && (
        <Card accent={colors.bad}>
          <P>{error || rec.error}</P>
        </Card>
      )}
      {rec.isRecording ? <Button title="취소" variant="ghost" onPress={() => rec.cancel()} /> : null}
    </Screen>
  );
}
