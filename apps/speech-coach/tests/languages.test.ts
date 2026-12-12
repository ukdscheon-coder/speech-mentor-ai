import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANG_ORDER, LANGUAGES, guessUiLang, isLangCode, langRules } from '../src/core/languages.ts';
import { tr } from '../src/core/i18n.ts';

test('지원 언어 7개가 모두 음성 설정을 가진다', () => {
  assert.equal(LANG_ORDER.length, 7);
  for (const code of LANG_ORDER) {
    const d = LANGUAGES[code];
    assert.equal(d.code, code);
    assert.match(d.ttsLocale, /^[a-z]{2,3}(-[A-Z]{2})?$/);
    assert.ok(d.voice.startsWith(d.ttsLocale), `${code} voice locale`);
    assert.ok(d.voiceMale.startsWith(d.ttsLocale), `${code} male voice locale`);
  }
});

test('한국어 음성은 ko-KR 의 Chirp 3 HD 음성', () => {
  assert.equal(LANGUAGES.ko.ttsLocale, 'ko-KR');
  assert.match(LANGUAGES.ko.voice, /^ko-KR-Chirp3-HD-/);
});

test('기기 로케일에서 화면 언어를 고르고 지원하지 않으면 영어', () => {
  assert.equal(guessUiLang('ko-KR'), 'ko');
  assert.equal(guessUiLang('ja'), 'ja');
  assert.equal(guessUiLang('zh-Hans-CN'), 'zh');
  assert.equal(guessUiLang('de-DE'), 'en');
  assert.equal(guessUiLang(undefined), 'en');
  assert.equal(isLangCode('vi'), true);
  assert.equal(isLangCode('xx'), false);
});

test('문구는 언어별로 다르고, 없는 번역은 영어로 대체한다', () => {
  assert.equal(tr('ko', 'replay'), '다시 듣기');
  assert.equal(tr('fr', 'replay'), 'Réécouter');
  assert.equal(tr('de' as never, 'replay'), 'Play again');
  assert.equal(tr('ko', 'streak', { n: 3 }), '3일 연속');
});

test('연습 언어와 피드백 언어를 나눠서 지시한다', () => {
  const rules = langRules({ targetLang: 'ko', feedbackLang: 'vi' }, 'ko').join('\n');
  assert.match(rules, /질문\(next\.question\)과 예시 문장.*Korean/);
  assert.match(rules, /모국어인 Vietnamese/);
  assert.match(rules, /조사\(은\/는/, '한국어 학습자 규칙 포함');
});

test('한국어가 아닌 연습 언어에는 한국어 학습자 규칙을 넣지 않는다', () => {
  const rules = langRules({ targetLang: 'ja', feedbackLang: 'en' }, 'ko').join('\n');
  assert.match(rules, /Japanese/);
  assert.doesNotMatch(rules, /조사/);
});

test('이전 설정(language)만 있으면 시나리오 언어를 따른다', () => {
  const rules = langRules({ language: 'en' }, 'en').join('\n');
  assert.match(rules, /질문\(next\.question\)과 예시 문장.*English/);
});
