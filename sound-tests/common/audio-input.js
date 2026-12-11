'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function readWav(file) {
  const data = fs.readFileSync(file);
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`${path.basename(file)} is not a RIFF/WAVE file`);
  }
  let format = null;
  let pcm = null;
  for (let at = 12; at + 8 <= data.length;) {
    const id = data.toString('ascii', at, at + 4);
    const size = data.readUInt32LE(at + 4);
    const start = at + 8;
    if (id === 'fmt ') {
      format = {
        code: data.readUInt16LE(start), channels: data.readUInt16LE(start + 2),
        sampleRate: data.readUInt32LE(start + 4), bits: data.readUInt16LE(start + 14)
      };
    } else if (id === 'data') pcm = data.subarray(start, Math.min(data.length, start + size));
    at = start + size + (size & 1);
  }
  if (!format || !pcm) throw new Error('WAV is missing its format or audio data');
  const bytes = format.bits / 8;
  if (![1, 2, 3, 4].includes(bytes) || ![1, 3].includes(format.code)) {
    throw new Error(`Unsupported WAV format ${format.code}, ${format.bits}-bit`);
  }
  const frames = Math.floor(pcm.length / (bytes * format.channels));
  const samples = new Float32Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < format.channels; channel += 1) {
      const at = (frame * format.channels + channel) * bytes;
      let value;
      if (format.code === 3 && bytes === 4) value = pcm.readFloatLE(at);
      else if (bytes === 1) value = (pcm[at] - 128) / 128;
      else if (bytes === 2) value = pcm.readInt16LE(at) / 32768;
      else if (bytes === 3) {
        let n = pcm[at] | (pcm[at + 1] << 8) | (pcm[at + 2] << 16);
        if (n & 0x800000) n |= 0xff000000;
        value = n / 8388608;
      } else value = pcm.readInt32LE(at) / 2147483648;
      sum += value;
    }
    samples[frame] = sum / format.channels;
  }
  return { samples, sampleRate: format.sampleRate, sourceChannels: format.channels };
}

async function readCompressed(file) {
  let decode;
  try { ({ default: decode } = await import('@audio/decode-aac')); } catch (_) {
    throw new Error('M4A/AAC decoding needs the test kit dependency (`npm install`)');
  }
  const bytes = fs.readFileSync(file);
  const input = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const audio = await decode(input);
  if (!audio.channelData?.length || !audio.sampleRate) throw new Error('The M4A/AAC decoder returned no audio');
  const frames = Math.min(...audio.channelData.map((channel) => channel.length));
  const samples = new Float32Array(frames);
  for (const channel of audio.channelData) for (let i = 0; i < frames; i += 1) samples[i] += channel[i] / audio.channelData.length;
  return { samples, sampleRate: audio.sampleRate, sourceChannels: audio.channelData.length };
}

async function loadAudio(file) {
  const absolute = path.resolve(file);
  if (!fs.existsSync(absolute)) throw new Error(`Recording not found: ${absolute}`);
  const decoded = path.extname(absolute).toLowerCase() === '.wav' ? readWav(absolute) : await readCompressed(absolute);
  const bytes = fs.readFileSync(absolute);
  return {
    ...decoded,
    path: absolute,
    fileName: path.basename(absolute),
    durationSeconds: decoded.samples.length / decoded.sampleRate,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex')
  };
}

module.exports = { loadAudio, readWav, readCompressed };
