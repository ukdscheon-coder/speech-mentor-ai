import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wavToPcm16, bytesToBase64 } from '../src/util.js';

// Builds a minimal 16-bit mono WAV with the given sample rate and samples.
function makeWav(rate, samples) {
  const dataLen = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const v = new DataView(buf);
  const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); s(8, 'WAVE');
  s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  s(36, 'data'); v.setUint32(40, dataLen, true);
  samples.forEach((x, i) => v.setInt16(44 + i * 2, x, true));
  return buf;
}

test('reads sample rate and raw PCM from a 16-bit WAV', () => {
  const { sampleRate, pcm } = wavToPcm16(makeWav(44100, [1, -2, 300]));
  assert.equal(sampleRate, 44100);
  assert.equal(pcm.byteLength, 6);
});

test('rejects non-WAV input', () => {
  assert.throws(() => wavToPcm16(new ArrayBuffer(64)), /Not a WAV/);
});

test('base64 round trip', () => {
  const bytes = new Uint8Array([0, 1, 2, 255]);
  assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString('base64'));
});
