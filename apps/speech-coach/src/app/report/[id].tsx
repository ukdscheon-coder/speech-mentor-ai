import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { compareMetrics, rateBandLabel } from '../../core/metrics';
import { MODES, getScenario } from '../../core/modes';
import type { SessionRecord } from '../../core/types';
import { setDraft } from '../../features/coaching/draft';
import { getSession } from '../../features/sessions/store';
import { speak, stopSpeaking } from '../../features/voice/tts';
import { Badge, Button, Card, H1, H2, P, Row, ScoreBar, ScoreCircle, Screen, Stat, styles as ui } from '../../ui/components';
import { colors, space } from '../../ui/theme';

const LEVEL = { surface: '표면적 이해', working: '실무적 이해', deep: '깊은 이해' } as const;
const OWN = { low: '낮음', medium: '보통', high: '높음' } as const;

export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rec, setRec] = useState<SessionRecord | null | undefined>(undefined);
  const [prev, setPrev] = useState<SessionRecord | null>(null);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    getSession(String(id)).then(async (r) => {
      setRec(r);
      if (r?.retryOf) setPrev(await getSession(r.retryOf));
    });
    return () => stopSpeaking();
  }, [id]);

  if (rec === undefined) return <ActivityIndicator style={{ marginTop: 80 }} color={colors.accent} />;
  if (rec === null)
    return (
      <Screen>
        <P>기록을 찾을 수 없어요.</P>
        <Button title="처음으로" onPress={() => router.replace('/')} />
      </Screen>
    );

  const m = MODES[rec.mode];
  const r = rec.report;
  const mt = rec.metrics;
  const ac = mt.acoustic;
  const sc = getScenario(rec.mode, rec.scenarioId);
  const diff = prev ? compareMetrics(prev.metrics, mt) : null;

  const retry = () => {
    setDraft({
      mode: rec.mode,
      scenarioId: rec.scenarioId,
      context: rec.context,
      maxTurns: rec.turns ? Math.max(3, rec.turns.filter((t) => t.role === 'user').length) : 5,
      retryOf: rec.id,
      focus: `${r.topFix.title} — ${r.topFix.how}`,
    });
    router.push(m.interaction === 'dialogue' ? '/session/dialogue' : { pathname: '/session/monologue', params: { mode: rec.mode } });
  };

  return (
    <Screen>
      <Row style={{ alignItems: 'center' }}>
        <Badge label={`${m.emoji} ${m.title} · ${sc.label}`} color={m.color} />
        {r.demo ? <Badge label="데모 결과 (AI 미연결)" color={colors.warn} /> : null}
      </Row>
      <H1>{rec.title}</H1>

      <Card>
        <Row style={{ alignItems: 'center', gap: space(4), flexWrap: 'nowrap' }}>
          <ScoreCircle score={r.overall} label="종합" />
          <View style={{ flex: 1, gap: 6 }}>
            <P>{r.headline}</P>
            {diff ? (
              <Text style={[ui.small, { color: diff.deliveryDelta >= 0 ? colors.good : colors.bad }]}>
                재도전 결과: 전달력 {diff.deliveryDelta >= 0 ? '+' : ''}
                {diff.deliveryDelta}점 · 군말 {diff.fillerDelta <= 0 ? '' : '+'}
                {diff.fillerDelta}/분
              </Text>
            ) : null}
          </View>
        </Row>
      </Card>

      <Card accent={colors.warn}>
        <Text style={ui.small}>🎯 지금 가장 먼저 고칠 한 가지</Text>
        <H2>{r.topFix.title}</H2>
        {r.topFix.why ? <P sub>{r.topFix.why}</P> : null}
        {r.topFix.how ? <P>👉 {r.topFix.how}</P> : null}
        {r.topFix.example ? (
          <Pressable onPress={() => speak(r.topFix.example, sc.language)}>
            <View style={{ backgroundColor: colors.surface2, padding: space(3), borderRadius: 10 }}>
              <Text style={ui.small}>따라 말해 보기 🔊</Text>
              <P>“{r.topFix.example}”</P>
            </View>
          </Pressable>
        ) : null}
        <Button title={m.interaction === 'dialogue' ? '같은 설정으로 다시 도전' : '이 포인트만 집중해서 재도전'} color={m.color} onPress={retry} />
      </Card>

      {r.rewrite ? (
        <Card>
          <H2>✍️ 이렇게 바꿔 말해 보세요</H2>
          <Text style={[ui.small, { textDecorationLine: 'line-through' }]}>{r.rewrite.before}</Text>
          <P style={{ color: colors.good }}>{r.rewrite.after}</P>
        </Card>
      ) : null}

      {r.understanding ? (
        <Card accent={m.color}>
          <H2>🧠 이해·작성 검증</H2>
          <Row>
            <Badge label={`이해 수준: ${LEVEL[r.understanding.level]}`} color={m.color} />
            <Badge label={`본인 이해 신호: ${OWN[r.understanding.ownershipSignal]}`} color={colors.accent2} />
          </Row>
          {r.understanding.ownershipReason ? <P sub>{r.understanding.ownershipReason}</P> : null}
          {r.understanding.verifiedPoints.map((x, i) => (
            <P key={`v${i}`}>✅ {x}</P>
          ))}
          {r.understanding.gaps.map((x, i) => (
            <P key={`g${i}`}>❓ {x}</P>
          ))}
          <Text style={ui.small}>※ 이 결과는 대화에서 나타난 '신호'이며 작성 여부를 단정하지 않아요.</Text>
        </Card>
      ) : null}

      {r.conversation ? (
        <Card accent={m.color}>
          <H2>💬 대화 흐름</H2>
          <P>⚖️ {r.conversation.balance}</P>
          <P>👂 {r.conversation.listening}</P>
          <P>⭐ {r.conversation.pivotalMoment}</P>
        </Card>
      ) : null}

      <Card>
        <H2>평가 항목</H2>
        {r.scores.map((x) => (
          <ScoreBar key={x.key} label={x.label} score={x.score} comment={x.comment} />
        ))}
      </Card>

      <Card>
        <H2>📊 말하는 방식 (측정값)</H2>
        <Row>
          <Stat
            label="말 속도"
            value={mt.rate ? `${mt.rate}` : '-'}
            hint={`${mt.rateUnit} · ${rateBandLabel(mt.rateBand)}`}
            tone={mt.rateBand === 'good' ? 'good' : mt.rateBand === 'unknown' ? undefined : 'warn'}
          />
          <Stat
            label="군말"
            value={`${mt.fillersPerMin}/분`}
            hint={mt.topFillers.length ? mt.topFillers.map((f) => `${f.word}×${f.count}`).join(' ') : '거의 없음'}
            tone={mt.fillersPerMin <= 2 ? 'good' : mt.fillersPerMin <= 5 ? 'warn' : 'bad'}
          />
          <Stat label="단정 못한 표현" value={`${mt.hedgeCount}회`} hint="~것 같아요, 아마…" tone={mt.hedgeCount <= 2 ? 'good' : 'warn'} />
          <Stat label="평균 문장 길이" value={`${mt.avgSentenceLen}자`} hint={`긴 문장 ${Math.round(mt.longSentenceRatio * 100)}%`} />
          {ac?.measured ? (
            <>
              <Stat label="쉼 비율" value={`${Math.round(ac.silenceRatio * 100)}%`} hint={`2초 이상 침묵 ${ac.longPauses}회`} tone={ac.silenceRatio > 0.45 ? 'warn' : 'good'} />
              <Stat label="목소리 변화" value={ac.levelVariation >= 0.08 ? '풍부' : ac.levelVariation >= 0.04 ? '보통' : '단조로움'} hint="음량 변화 기반 추정" tone={ac.levelVariation >= 0.04 ? 'good' : 'warn'} />
            </>
          ) : null}
          <Stat label="전달력 지표 점수" value={`${mt.deliveryScore}`} hint="AI 없이 계산한 기준선" />
        </Row>
        {mt.speakers ? (
          <View style={{ marginTop: space(2) }}>
            <Text style={ui.small}>화자별 발화 비율</Text>
            {mt.speakers.map((sp) => (
              <ScoreBar key={sp.speaker} label={`${sp.speaker} · 질문 ${sp.questions}회 · ${sp.turns}턴`} score={Math.round(sp.share * 100)} />
            ))}
          </View>
        ) : null}
      </Card>

      {r.strengths.length ? (
        <Card accent={colors.good}>
          <H2>👍 잘한 점</H2>
          {r.strengths.map((x, i) => (
            <P key={i}>• {x}</P>
          ))}
        </Card>
      ) : null}

      <Card>
        <H2>🏋️ 연습 과제</H2>
        {r.drills.map((x, i) => (
          <P key={i}>
            {i + 1}. {x}
          </P>
        ))}
        <Text style={[ui.small, { marginTop: space(2) }]}>다음 목표</Text>
        <P>{r.nextGoal}</P>
      </Card>

      <Card>
        <Pressable onPress={() => setShowText((v) => !v)}>
          <H2>{showText ? '▾' : '▸'} {rec.turns ? '대화 기록' : '전사문'}</H2>
        </Pressable>
        {showText &&
          (rec.turns
            ? rec.turns.map((t, i) => (
                <View key={i} style={{ marginBottom: space(2) }}>
                  <Text style={ui.small}>{t.role === 'ai' ? 'AI' : '나'}{t.score ? ` · ${t.score}점` : ''}</Text>
                  <P>{t.text}</P>
                  {t.feedback ? <Text style={ui.small}>💡 {t.feedback}</Text> : null}
                </View>
              ))
            : rec.segments?.length
              ? rec.segments.map((g, i) => (
                  <P key={i}>
                    <Text style={{ color: colors.accent2, fontWeight: '700' }}>{g.speaker}: </Text>
                    {g.text}
                  </P>
                ))
              : <P>{rec.transcript}</P>)}
      </Card>

      <Button title="홈으로" variant="ghost" onPress={() => router.replace('/')} />
    </Screen>
  );
}
