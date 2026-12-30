// Encode an AudioBuffer to an MP3 Blob using the vendored lamejs encoder
// (loaded as a global by js/vendor/lame.min.js). Pure JS, no build step.

function floatToInt16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function audioBufferToMp3(buffer, kbps = 192) {
  const lame = globalThis.lamejs;
  if (!lame || !lame.Mp3Encoder) throw new Error('MP3 encoder not loaded');

  const channels = buffer.numberOfChannels >= 2 ? 2 : 1;
  const enc = new lame.Mp3Encoder(channels, buffer.sampleRate, kbps);
  const left = floatToInt16(buffer.getChannelData(0));
  const right = channels === 2 ? floatToInt16(buffer.getChannelData(1)) : null;

  const BLOCK = 1152; // MP3 frame size
  const chunks = [];
  for (let i = 0; i < left.length; i += BLOCK) {
    const l = left.subarray(i, i + BLOCK);
    const buf = channels === 2
      ? enc.encodeBuffer(l, right.subarray(i, i + BLOCK))
      : enc.encodeBuffer(l);
    if (buf.length) chunks.push(new Int8Array(buf));
  }
  const tail = enc.flush();
  if (tail.length) chunks.push(new Int8Array(tail));

  return new Blob(chunks, { type: 'audio/mpeg' });
}
