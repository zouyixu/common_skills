#!/usr/bin/env node
/**
 * DeepSeek TTS: text file -> MP3 (default 128kbps), named after article title.
 * Usage: node tts.cjs <text-file> [--title "..."] [--voice stella|tide]
 *        [--outdir "D:\Download\Media"] [--bitrate 128k] [--keep-wav] [--ffmpeg <path>]
 * API key: env DEEPSEEK_API_KEY, fallback Windows registry (Machine/User). Never printed.
 */
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');

function fail(msg) { console.error('ERROR: ' + msg); process.exit(1); }

function parseArgs(argv) {
  const args = { outdir: 'D:\\Download\\Media', bitrate: '128k', voice: 'stella', keepWav: false };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--title') args.title = argv[++i];
    else if (a === '--voice') args.voice = argv[++i];
    else if (a === '--outdir') args.outdir = argv[++i];
    else if (a === '--bitrate') args.bitrate = argv[++i];
    else if (a === '--ffmpeg') args.ffmpeg = argv[++i];
    else if (a === '--keep-wav') args.keepWav = true;
    else pos.push(a);
  }
  args.textFile = pos[0];
  return args;
}

function getKey() {
  if (process.env.DEEPSEEK_API_KEY) return process.env.DEEPSEEK_API_KEY.trim();
  for (const scope of ['Machine', 'User']) {
    try {
      const k = execSync(
        `powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('DEEPSEEK_API_KEY','${scope}')"`,
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      if (k) return k;
    } catch {}
  }
  fail('DEEPSEEK_API_KEY not found in environment or registry.');
}

// Windows illegal filename chars -> fullwidth equivalents
function sanitizeTitle(t) {
  const map = { '\\': '＼', '/': '／', ':': '：', '*': '＊', '?': '？', '"': '＂', '<': '＜', '>': '＞', '|': '｜' };
  return t.replace(/[\\/:*?"<>|]/g, c => map[c]).replace(/\s+/g, ' ').trim().slice(0, 120) || 'audio';
}

function uniquePath(dir, base, ext) {
  let p = path.join(dir, base + ext), n = 2;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${n++})` + ext);
  return p;
}

function findFfmpeg(explicit) {
  if (explicit) { if (fs.existsSync(explicit)) return explicit; fail('ffmpeg not found at ' + explicit); }
  try {
    const w = execSync('where ffmpeg', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(/\r?\n/)[0];
    if (w) return w;
  } catch {}
  const known = 'D:\\Program Files (x86)\\ffmpeg-2025-11-24\\bin\\ffmpeg.exe';
  if (fs.existsSync(known)) return known;
  fail('ffmpeg not found. Pass --ffmpeg <path>.');
}

// Fix streaming WAV header (0xFFFFFFFF placeholders) so players show correct duration
function fixWav(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF') fail('Response is not WAV. Head: ' + buf.toString('utf8').slice(0, 400));
  buf.writeUInt32LE(buf.length - 8, 4);
  const i = buf.indexOf('data');
  if (i < 0) fail('WAV has no data chunk.');
  const dataSize = buf.length - i - 8;
  buf.writeUInt32LE(dataSize, i + 4);
  const ch = buf.readUInt16LE(22), sr = buf.readUInt32LE(24), bits = buf.readUInt16LE(34);
  return { seconds: dataSize / (sr * ch * bits / 8), sampleRate: sr, channels: ch, bits };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.textFile) fail('Usage: node tts.cjs <text-file> [--title ...] [--voice stella|tide] [--outdir ...] [--bitrate 128k] [--keep-wav] [--ffmpeg ...]');
  if (!['stella', 'tide'].includes(args.voice)) fail('voice must be stella (female) or tide (male).');
  const text = fs.readFileSync(args.textFile, 'utf8').trim();
  if (!text) fail('Text file is empty.');
  const title = sanitizeTitle(args.title || text.split(/\r?\n/).find(l => l.trim()) || 'audio');

  fs.mkdirSync(args.outdir, { recursive: true });
  const mp3Path = uniquePath(args.outdir, title, '.mp3');
  const wavPath = args.keepWav ? uniquePath(args.outdir, title, '.wav') : mp3Path.slice(0, -4) + '.tmp.wav';

  console.log(`Synthesizing: ${text.length} chars, voice=${args.voice} (${args.voice === 'stella' ? 'female' : 'male'})`);
  const res = await fetch('https://api.deepseek.com/v1/tools/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getKey() },
    body: JSON.stringify({ text, voice_id: args.voice, format: 'wav', filter_markdown: true }),
  });
  if (res.status !== 200) fail(`HTTP ${res.status}: ${(await res.text()).slice(0, 800)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const info = fixWav(buf);
  fs.writeFileSync(wavPath, buf);

  const ffmpeg = findFfmpeg(args.ffmpeg);
  try {
    execFileSync(ffmpeg, ['-y', '-i', wavPath, '-codec:a', 'libmp3lame', '-b:a', args.bitrate, mp3Path],
      { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (e) {
    fail('ffmpeg conversion failed: ' + String(e.stderr || e.message).slice(-500));
  }
  if (!args.keepWav) fs.unlinkSync(wavPath);

  const mm = Math.floor(info.seconds / 60), ss = Math.round(info.seconds % 60);
  console.log('OK');
  console.log('mp3: ' + mp3Path);
  if (args.keepWav) console.log('wav: ' + wavPath);
  console.log(`duration: ${mm}m${String(ss).padStart(2, '0')}s | bitrate: ${args.bitrate} | size: ${(fs.statSync(mp3Path).size / 1048576).toFixed(2)} MB | source: ${info.sampleRate}Hz ${info.channels}ch ${info.bits}bit`);
}

main().catch(e => fail(e.message));