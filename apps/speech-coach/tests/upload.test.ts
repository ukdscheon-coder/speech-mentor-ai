import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectKind, decodeText } from '../server/_lib/extract.js';

test('파일 종류는 확장자와 내용으로 판별한다', () => {
  assert.equal(detectKind('memo.txt', new TextEncoder().encode('안녕하세요')), 'text');
  assert.equal(detectKind('scan.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 'image');
  // PDF 는 %PDF 로 시작
  assert.equal(detectKind('report.pdf', new TextEncoder().encode('%PDF-1.4')), 'pdf');
});

test('UTF-8 텍스트를 그대로 읽는다', () => {
  assert.equal(decodeText(new TextEncoder().encode('발표 연습 1회')), '발표 연습 1회');
});
