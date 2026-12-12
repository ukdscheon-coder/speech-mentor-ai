import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { tr, type Key } from '../../core/i18n';
import { LANG_ORDER, LANGUAGES, type LangCode } from '../../core/languages';
import { MODES, getScenario, isModeId } from '../../core/modes';
import { setDraft } from '../../features/coaching/draft';
import { useUiLang } from '../../features/settings/store';
import { Button, Card, Chip, H2, P, Row, Screen, styles as ui } from '../../ui/components';
import { colors, radius, space } from '../../ui/theme';

export default function Setup() {
  const L = useUiLang();
  const params = useLocalSearchParams<{ mode: string }>();
  const mode = isModeId(params.mode) ? params.mode : 'presentation';
  const m = MODES[mode];
  const [scenarioId, setScenario] = useState(m.scenarios[0].id);
  const sc = getScenario(mode, scenarioId);
  // 연습 언어는 상황에 맞춰 기본값을 주고, 학습자가 바꿀 수 있습니다
  const [target, setTarget] = useState<LangCode>(sc.language);
  const [feedback, setFeedback] = useState<LangCode>(L);
  const [topic, setTopic] = useState('');
  const [material, setMaterial] = useState('');
  const [maxTurns, setMaxTurns] = useState(5);

  const pick = (id: string) => {
    setScenario(id);
    setTarget(getScenario(mode, id).language);
  };

  const start = () => {
    setDraft({
      mode,
      scenarioId,
      maxTurns,
      context: {
        topic: topic.trim(),
        material: material.trim(),
        language: target === 'en' ? 'en' : 'ko',
        targetLang: target,
        feedbackLang: feedback,
      },
    });
    router.push(m.interaction === 'dialogue' ? '/session/dialogue' : { pathname: '/session/monologue', params: { mode } });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: tr(L, `mode.${mode}.title` as Key) }} />
      <P sub>{tr(L, `mode.${mode}.subtitle` as Key)}</P>

      <Card>
        <H2>{tr(L, 'scenario')}</H2>
        <Row>
          {m.scenarios.map((x) => (
            <Chip key={x.id} label={x.label} active={x.id === scenarioId} color={m.color} onPress={() => pick(x.id)} />
          ))}
        </Row>
      </Card>

      <Card>
        <H2>{tr(L, 'targetLang')}</H2>
        <Row style={{ flexWrap: 'wrap' }}>
          {LANG_ORDER.map((code) => (
            <Chip key={code} label={LANGUAGES[code].native} active={target === code} color={m.color} onPress={() => setTarget(code)} />
          ))}
        </Row>
        <Text style={ui.small}>{tr(L, 'feedbackLang')}</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          {LANG_ORDER.map((code) => (
            <Chip key={code} label={LANGUAGES[code].native} active={feedback === code} color={colors.accent} onPress={() => setFeedback(code)} />
          ))}
        </Row>
      </Card>

      <Card>
        <H2>{tr(L, 'topic')}</H2>
        <TextInput value={topic} onChangeText={setTopic} placeholder={m.topicPlaceholder} placeholderTextColor={colors.faint} style={input} />
        {m.materialLabel ? (
          <>
            <Text style={[ui.small, { marginTop: space(2) }]}>{m.materialLabel}</Text>
            <TextInput
              value={material}
              onChangeText={setMaterial}
              placeholder={m.materialPlaceholder}
              placeholderTextColor={colors.faint}
              multiline
              style={[input, { minHeight: 110, textAlignVertical: 'top' }]}
            />
          </>
        ) : null}
      </Card>

      {m.interaction === 'dialogue' ? (
        <Card>
          <H2>{tr(L, 'questions')}</H2>
          <Row>
            {[3, 5, 7].map((n) => (
              <Chip key={n} label={tr(L, 'questionsN', { n })} active={maxTurns === n} color={m.color} onPress={() => setMaxTurns(n)} />
            ))}
          </Row>
          <Text style={ui.small}>{tr(L, 'dialogueHint')}</Text>
        </Card>
      ) : (
        <Card>
          <Text style={ui.small}>{tr(L, 'recordHint')}</Text>
        </Card>
      )}

      <View style={{ marginTop: space(2) }}>
        <Button title={m.interaction === 'dialogue' ? tr(L, 'startDialogue') : tr(L, 'startRecord')} color={m.color} onPress={start} />
      </View>
    </Screen>
  );
}

const input = {
  backgroundColor: colors.surface2,
  color: colors.text,
  borderRadius: radius.sm,
  borderWidth: 1,
  borderColor: colors.border,
  padding: space(3),
  fontSize: 15,
} as const;
