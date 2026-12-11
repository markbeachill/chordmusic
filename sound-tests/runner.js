#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { loadAudio } = require('./common/audio-input');
const { validateResult } = require('./common/result-schema');
const { detectors, select } = require('./registry');

const ROOT = __dirname;
function parseArgs(args) {
  const out = { detectors: null, mode: 'offline', list: false, recording: null };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--list') out.list = true;
    else if (arg === '--detector') out.detectors = String(args[++i] || '').split(',').filter(Boolean);
    else if (arg.startsWith('--detector=')) out.detectors = arg.slice(11).split(',').filter(Boolean);
    else if (arg === '--mode') out.mode = args[++i];
    else if (arg.startsWith('--mode=')) out.mode = arg.slice(7);
    else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
    else if (!out.recording) out.recording = arg;
    else throw new Error(`Unexpected argument ${arg}`);
  }
  if (!['offline', 'simulated-live'].includes(out.mode)) throw new Error('Mode must be offline or simulated-live');
  return out;
}

function recording(id) {
  const file = path.join(ROOT, 'recordings', id, 'recording.json');
  if (!fs.existsSync(file)) throw new Error(`Unknown recording ${id}`);
  const value = JSON.parse(fs.readFileSync(file, 'utf8'));
  value.manifestPath = file;
  value.audioPath = path.resolve(path.dirname(file), value.file);
  return value;
}

function nextRun(id) {
  const directory = path.join(ROOT, 'results', id);
  fs.mkdirSync(directory, { recursive: true });
  const used = fs.readdirSync(directory, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => /^run(\d+)$/.exec(item.name)?.[1]).filter(Boolean).map(Number);
  const number = Math.max(0, ...used) + 1;
  return { id: `run${String(number).padStart(3, '0')}`, directory: path.join(directory, `run${String(number).padStart(3, '0')}`) };
}

function revision() {
  try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: path.join(ROOT, '..'), encoding: 'utf8' }).trim(); } catch (_) { return null; }
}

function list() {
  console.log('Detectors');
  for (const item of detectors) console.log(`${item.id}  ${item.name}  ${item.available ? item.version : `unavailable — ${item.unavailableReason}`}`);
  console.log('\nRecordings');
  const root = path.join(ROOT, 'recordings');
  for (const entry of fs.readdirSync(root, { withFileTypes: true }).filter((item) => item.isDirectory())) {
    const item = recording(entry.name);
    console.log(`${item.id}  ${item.name}  ${fs.existsSync(item.audioPath) ? path.relative(path.join(ROOT, '..'), item.audioPath) : 'file missing'}`);
  }
}

async function run(options) {
  if (!options.recording) throw new Error('Give a recording ID, for example: node sound-tests/runner.js sound001');
  const source = recording(options.recording);
  if (!fs.existsSync(source.audioPath)) {
    throw new Error(`${source.id} is registered, but its recording is missing. Put it at ${source.audioPath}`);
  }
  const chosen = select(options.detectors, options.mode);
  for (const detector of chosen) if (!detector.modes.includes(options.mode)) throw new Error(`${detector.id} does not support ${options.mode}`);
  const audio = await loadAudio(source.audioPath);
  const slot = nextRun(source.id);
  fs.mkdirSync(slot.directory, { recursive: false });
  const timestamp = new Date().toISOString();
  const runInfo = {
    schemaVersion: 1, id: slot.id, timestamp, mode: options.mode,
    chordMusicVersion: require('../package.json').version, revision: revision(),
    recording: { id: source.id, name: source.name, fileName: audio.fileName, sha256: audio.sha256, durationSeconds: audio.durationSeconds, sampleRate: audio.sampleRate, sourceChannels: audio.sourceChannels },
    detectors: chosen.map((item) => ({ id: item.id, name: item.name, version: item.version }))
  };
  fs.writeFileSync(path.join(slot.directory, 'run.json'), `${JSON.stringify(runInfo, null, 2)}\n`);
  console.log(`${source.id} / ${slot.id}: ${audio.durationSeconds.toFixed(2)} s, ${audio.sampleRate} Hz, ${audio.sourceChannels} channel(s)`);
  for (const detector of chosen) {
    const body = await detector.analyse(audio, { mode: options.mode, recording: source });
    const result = validateResult({
      schemaVersion: 1,
      detector: { id: detector.id, name: detector.name, version: detector.version },
      recording: runInfo.recording,
      run: { id: slot.id, timestamp, mode: options.mode, chordMusicVersion: runInfo.chordMusicVersion, revision: runInfo.revision },
      ...body
    });
    fs.writeFileSync(path.join(slot.directory, `${detector.id}.json`), `${JSON.stringify(result, null, 2)}\n`);
    console.log(`${detector.id} ${detector.name}: ${result.final.eventCount} events; chord ${result.final.dominantChord || 'not sure'}; ${result.final.processingMilliseconds} ms`);
  }
  console.log(`Stored ${path.relative(path.join(ROOT, '..'), slot.directory)}`);
  return slot.directory;
}

if (require.main === module) {
  (async () => { try {
    const options = parseArgs(process.argv.slice(2));
    if (options.list) list(); else await run(options);
  } catch (error) { console.error(`Sound test failed: ${error.message}`); process.exitCode = 1; } })();
}

module.exports = { parseArgs, recording, nextRun, revision, run };
