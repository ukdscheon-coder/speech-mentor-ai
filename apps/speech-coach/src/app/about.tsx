import { useEffect, useState } from 'react';
import { api, API_BASE, type Health } from '../services/api';
import { Card, H2, P, Screen } from '../ui/components';

export default function About() {
  const [h, setH] = useState<Health | null>(null);
  useEffect(() => {
    api.health().then(setH).catch(() => setH(null));
  }, []);
  return (
    <Screen>
      <Card>
        <H2>Speech Coach</H2>
        <P sub>
          AI가 글을 대신 써 주는 시대에는 "직접 말로 설명할 수 있는가"가 실력과 작성 여부를 증명합니다. Speech Coach는 발표·인터뷰·대화·지식 설명을 듣고 분석해, 한 번에 하나씩 고칠 점을 알려 주는 말하기 멘토입니다.
        </P>
      </Card>
      <Card>
        <H2>개인정보</H2>
        <P sub>• 녹음 원본은 분석에만 쓰이고 서버와 기기에 저장되지 않아요.</P>
        <P sub>• 전사문·지표·리포트는 이 기기 안에만 저장돼요 (계정 없음).</P>
        <P sub>• 다른 사람과의 대화를 녹음할 때는 반드시 동의를 받아 주세요.</P>
      </Card>
      <Card>
        <H2>연결 상태</H2>
        <P sub>서버: {API_BASE || '현재 사이트 (/api)'}</P>
        <P sub>AI: {h ? (h.ai === 'gemini' ? `Gemini (${h.model})` : '데모 모드 — AI 키 미설정') : '확인 불가'}</P>
      </Card>
    </Screen>
  );
}
