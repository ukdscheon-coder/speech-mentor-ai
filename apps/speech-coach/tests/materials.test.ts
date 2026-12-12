import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeFormat, checkAmounts, buildFormatProfile } from '../server/_lib/format-profile.js';

// 합성 예시 (실제 문서가 아님). 이름과 금액은 모두 임의 값.
const DRAFT = [
  '1. 관련근거 : 기관명-000(2020.01.01) 사업 운영 계획',
  '나. 지출내역',
  '50,000',
  '200,000',
  '계',
  '250,000',
  '현수막 제작',
  '33,000원(400*70)*1장',
].join('\n');

test('형식 프로필은 종류와 구조만 담고 본문 단어는 담지 않는다', () => {
  const p = buildFormatProfile(DRAFT);
  assert.equal(p.kind, 'draft-expense');
  assert.equal(p.hasTotalRow, true);
  const s = JSON.stringify(p);
  for (const word of ['현수막', '지출내역', '2020', '기관명']) assert.equal(s.includes(word), false, word);
});

test('합계가 항목 합과 같으면 통과, 틀린 제품 금액은 표시한다', () => {
  const c = checkAmounts(DRAFT);
  assert.equal(c.totals[0].ok, true);
  assert.deepEqual(c.products, [{ stated: 33000, computed: 28000, ok: false }]);
  assert.equal(c.mismatches, 1);
});

test('같은 구조는 같은 지문을 갖는다', () => {
  assert.equal(analyzeFormat(DRAFT).fingerprint, analyzeFormat(DRAFT.replace('50,000', '60,000')).fingerprint);
});
