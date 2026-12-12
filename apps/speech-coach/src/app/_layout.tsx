import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../ui/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
          headerBackTitle: '뒤로',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false, title: 'Speech Coach' }} />
        <Stack.Screen name="setup/[mode]" options={{ title: '세션 준비' }} />
        <Stack.Screen name="session/monologue" options={{ title: '녹음', gestureEnabled: false }} />
        <Stack.Screen name="session/dialogue" options={{ title: '양방향 대화', gestureEnabled: false }} />
        <Stack.Screen name="report/[id]" options={{ title: '코칭 리포트' }} />
        <Stack.Screen name="history" options={{ title: '성장 기록' }} />
        <Stack.Screen name="about" options={{ title: '앱 정보' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
