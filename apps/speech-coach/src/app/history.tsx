import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import { MODES, MODE_ORDER } from '../core/modes';
import { metricIssues, recurringIssues } from '../core/progress';
import type { ModeId } from '../core/types';
import { clearSessions } from '../features/sessions/store';
import { useSessions } from '../features/sessions/useSessions';
import { Button, Card, Chip, H2, P, Row, Screen, styles as ui } from '../ui/components';
import { colors, scoreColor, space } from '../ui/theme';

function Bars({ values, color }: { values: number[]; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6 }}>
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <Text style={{ color: colors.sub, fontSize: 10 }}>{v}</Text>
          <View style={{ width: '100%', height: Math.max(4, v), backgroundColor: color, borderRadius: 4, opacity: 0.5 + (i / values.length) * 0.5 }} />
        </View>
      ))}
    </View>
  );
}

export default function History() {
  const all = useSessions() ?? [];
  const [filter, setFilter] = useState<ModeId | 'all'>('all');
  const list = filter === 'all' ? all : all.filter((s) => s.mode === filter);
  const recent = [...list].slice(0, 12).reverse();
  const rec = recurringIssues(all);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

  const clear = () => {
    const go = () => clearSessions();
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('모든 기록을 삭제할까요?')) go();
    } else Alert.alert('기록 삭제', '모든 기록을 삭제할까요?', [{ text: '취소' }, { text: '삭제', style: 'destructive', onPress: go }]);
  };

  return (
    <Screen>
      <Row>
        <Chip label="전체" active={filter === 'all'} onPress={() => setFilter('all')} />
        {MODE_ORDER.map((id) => (
          <Chip key={id} label={`${MODES[id].emoji} ${MODES[id].title}`} active={filter === id} color={MODES[id].color} onPress={() => setFilter(id)} />
        ))}
      </Row>

      {list.length === 0 ? (
        <Card>
          <P>아직 기록이 없어요. 첫 세션을 시작해 보세요!</P>
          <Button title="연습하러 가기" onPress={() => router.replace('/')} />
        </Card>
      ) : (
        <>
          <Card>
            <H2>종합 점수 추이</H2>
            <Text style={ui.small}>
              최근 {recent.length}회 평균 {avg(recent.map((s) => s.report.overall))}점 · 전달력 평균 {avg(recent.map((s) => s.metrics.deliveryScore))}점
            </Text>
            <Bars values={recent.map((s) => s.report.overall)} color={colors.accent} />
          </Card>
          <Card>
            <H2>군말 (분당) 추이</H2>
            <Bars values={recent.map((s) => Math.round(s.metrics.fillersPerMin * 10) / 10)} color={colors.warn} />
          </Card>
          {rec.length ? (
            <Card accent={colors.warn}>
              <H2>반복되는 패턴</H2>
              {rec.map((i) => (
                <P key={i.key}>
                  • <Text style={{ fontWeight: '700' }}>{i.label}</Text> — {i.goal}
                </P>
              ))}
            </Card>
          ) : null}
          <H2>모든 세션</H2>
          {list.map((s) => (
            <Pressable key={s.id} onPress={() => router.push({ pathname: '/report/[id]', params: { id: s.id } })}>
              <Card>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={ui.p} numberOfLines={1}>
                      {MODES[s.mode].emoji} {s.title}
                    </Text>
                    <Text style={ui.small}>
                      {new Date(s.createdAt).toLocaleString('ko-KR')}
                      {metricIssues(s.metrics).length ? ` · ${metricIssues(s.metrics).map((i) => i.label).join(', ')}` : ''}
                    </Text>
                  </View>
                  <Text style={{ color: scoreColor(s.report.overall), fontWeight: '800', fontSize: 20 }}>{s.report.overall}</Text>
                </Row>
              </Card>
            </Pressable>
          ))}
          <View style={{ marginTop: space(4) }}>
            <Button title="모든 기록 삭제" variant="ghost" onPress={clear} />
          </View>
        </>
      )}
    </Screen>
  );
}
