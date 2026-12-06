export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function readJson(request) {
  return request.json().catch(() => ({}));
}

export function methodNotAllowed(method, allowed) {
  return method === allowed ? null : json({ error: `Use ${allowed}.` }, 405);
}

// Reads a 16-bit PCM WAV file and returns its raw samples and sample rate.
export function wavToPcm16(buffer) {
  const view = new DataView(buffer);
  const tag = (offset, len) => String.fromCharCode(...new Uint8Array(buffer, offset, len));
  if (buffer.byteLength < 12 || tag(0, 4) !== 'RIFF' || tag(8, 4) !== 'WAVE') throw new Error('Not a WAV file');
  let offset = 12;
  let sampleRate = 24000;
  let bits = 16;
  while (offset + 8 <= buffer.byteLength) {
    const id = tag(offset, 4);
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') {
      sampleRate = view.getUint32(offset + 12, true);
      bits = view.getUint16(offset + 22, true);
    } else if (id === 'data') {
      if (bits !== 16) throw new Error('Expected 16-bit PCM audio');
      const start = offset + 8;
      const length = Math.min(size, buffer.byteLength - start);
      return { sampleRate, pcm: new Uint8Array(buffer, start, length) };
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error('No audio data in WAV file');
}

export function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
