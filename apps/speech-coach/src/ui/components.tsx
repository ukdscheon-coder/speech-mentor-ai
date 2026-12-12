import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, scoreColor, space } from './theme';

export function Screen({ children, scroll = true, edges }: { children: ReactNode; scroll?: boolean; edges?: ('top' | 'bottom')[] }) {
  return (
    <SafeAreaView style={styles.screen} edges={edges ?? ['bottom']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.inner}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.inner, { flex: 1, padding: space(4) }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style, accent }: { children: ReactNode; style?: StyleProp<ViewStyle>; accent?: string }) {
  return <View style={[styles.card, accent ? { borderLeftWidth: 4, borderLeftColor: accent } : null, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={styles.h1}>{children}</Text>;
}
export function H2({ children }: { children: ReactNode }) {
  return <Text style={styles.h2}>{children}</Text>;
}
export function P({ children, sub, style }: { children: ReactNode; sub?: boolean; style?: StyleProp<any> }) {
  return <Text style={[styles.p, sub && { color: colors.sub }, style]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  color,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  color?: string;
}) {
  const bg = variant === 'primary' ? color ?? colors.accent : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: variant === 'ghost' ? colors.border : bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator color={colors.onAccent} /> : <Text style={styles.btnText}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: color ?? colors.accent, borderColor: color ?? colors.accent }]}
    >
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, color = colors.faint }: { label: string; color?: string }) {
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function ScoreCircle({ score, size = 96, label }: { score: number; size?: number; label?: string }) {
  const c = scoreColor(score);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, borderColor: c }]}>
        <Text style={[styles.circleNum, { color: c, fontSize: size * 0.34 }]}>{score}</Text>
      </View>
      {label ? <Text style={styles.circleLabel}>{label}</Text> : null}
    </View>
  );
}

export function ScoreBar({ label, score, comment }: { label: string; score: number; comment?: string }) {
  return (
    <View style={{ marginBottom: space(3) }}>
      <View style={styles.rowBetween}>
        <Text style={styles.p}>{label}</Text>
        <Text style={[styles.p, { color: scoreColor(score), fontWeight: '700' }]}>{score}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(3, score)}%`, backgroundColor: scoreColor(score) }]} />
      </View>
      {comment ? <Text style={[styles.small, { marginTop: 4 }]}>{comment}</Text> : null}
    </View>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'good' | 'warn' | 'bad' }) {
  const color = tone ? { good: colors.good, warn: colors.warn, bad: colors.bad }[tone] : colors.text;
  return (
    <View style={styles.stat}>
      <Text style={styles.small}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {hint ? <Text style={styles.small}>{hint}</Text> : null}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: space(4), paddingBottom: space(16) },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: space(4) },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space(4), borderWidth: 1, borderColor: colors.border, gap: space(2) },
  h1: { color: colors.text, fontSize: 26, fontWeight: '800' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '700' },
  p: { color: colors.text, fontSize: 15, lineHeight: 22 },
  small: { color: colors.sub, fontSize: 12.5, lineHeight: 18 },
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.md, alignItems: 'center', borderWidth: 1 },
  btnText: { color: colors.onAccent, fontWeight: '700', fontSize: 16 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 },
  chipText: { color: colors.sub, fontWeight: '600', fontSize: 14 },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  circle: { borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  circleNum: { fontWeight: '800' },
  circleLabel: { color: colors.sub, marginTop: 6, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, backgroundColor: colors.surface2, borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  fill: { height: 8, borderRadius: 4 },
  stat: { backgroundColor: colors.surface2, borderRadius: radius.sm, padding: space(3), minWidth: '47%', flexGrow: 1, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800' },
});
