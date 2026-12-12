import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

/** 큰 녹음 버튼 + 음량에 반응하는 링 (말하는 동안 시각 피드백) */
export function RecordButton({
  recording,
  level,
  onPress,
  disabled,
  color = colors.accent,
  label,
}: {
  recording: boolean;
  level: number;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  label?: string;
}) {
  const ring = 120 + (recording ? level * 70 : 0);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={s.wrap}>
      <View style={[s.ring, { width: ring, height: ring, borderRadius: ring / 2, borderColor: recording ? colors.bad : color, opacity: recording ? 0.5 : 0.25 }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recording ? '녹음 멈추기' : '녹음 시작'}
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [s.btn, { backgroundColor: recording ? colors.bad : color, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 }]}
      >
        <View style={recording ? s.stopIcon : s.micDot} />
      </Pressable>
      </View>
      {label ? <Text style={s.label}>{label}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', width: 200, height: 200 },
  ring: { position: 'absolute', borderWidth: 8 },
  btn: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  micDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff' },
  stopIcon: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#fff' },
  label: { color: colors.sub, marginTop: 4, fontSize: 14, textAlign: 'center' },
});
