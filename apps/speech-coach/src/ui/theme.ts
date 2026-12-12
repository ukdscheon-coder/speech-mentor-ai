/* 따뜻한 종이 느낌의 밝은 테마. 네온 그라데이션 대신 차분한 색을 씁니다. */
export const colors = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surface2: '#F0EDE6',
  border: '#E2DDD2',
  text: '#1E2329',
  onAccent: '#FFFFFF',
  sub: '#58606B',
  faint: '#8B929B',
  accent: '#2F6B5A',
  accent2: '#A9643B',
  good: '#2E7D5B',
  warn: '#A16207',
  bad: '#B42318',
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
export const space = (n: number) => n * 4;

export function scoreColor(score: number) {
  if (score >= 80) return colors.good;
  if (score >= 60) return colors.warn;
  return colors.bad;
}
