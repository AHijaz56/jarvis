// Voice output cleanup: Classic replies are text only; the old Classic voice providers are gone.
// Live mode keeps its Gemini Live voices. Old voice settings and TTS secrets are cleaned up on load. Run: npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIVE_VOICES, LIVE_DEFAULT_VOICE, LIVE_LOOK_VOICES, liveLookVoice } from '../livevoices.mjs';
import { LISTEN_SECS, listenWait, listensAfter, endsWithQuestion } from '../listen.mjs';
import { createSecrets } from '../secrets.mjs';

// The Live voices: 30 unique prebuilt voices, a valid default, and one default per look.
assert.equal(LIVE_VOICES.length, 30);
assert.equal(new Set(LIVE_VOICES.map((v) => v.id)).size, 30);
assert.ok(LIVE_VOICES.every((v) => v.id && v.style));
assert.ok(LIVE_VOICES.some((v) => v.id === LIVE_DEFAULT_VOICE));
assert.deepEqual(Object.keys(LIVE_LOOK_VOICES), ['jarvis', 'glayos', 'ultren', 'sarah', 'adrian', 'rita']);
for (const [look, voice] of Object.entries(LIVE_LOOK_VOICES)) {
  assert.ok(LIVE_VOICES.some((v) => v.id === voice), `${look}'s Live voice is prebuilt`);
  assert.equal(liveLookVoice(look), voice);
}
assert.equal(liveLookVoice('unknown'), LIVE_DEFAULT_VOICE);

// Auto-listen helpers moved out of the removed speech module.
assert.deepEqual(LISTEN_SECS, [3, 5, 8, 10, 15]);
assert.equal(listenWait(8), 8);
assert.equal(listenWait(99), 8);
assert.equal(endsWithQuestion('Shall we?'), true);
assert.equal(endsWithQuestion('All done.'), false);
assert.equal(listensAfter('Ready?', false), true);
assert.equal(listensAfter('Ready.', true), true);
assert.equal(listensAfter('Ready.', false), false);

// Spawn the real sidecar with an old config + old TTS secrets in a temp data dir.
const SIDEKICK = fileURLToPath(new URL('../sidekick.mjs', import.meta.url));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-voice-removal-'));
const data = path.join(home, 'data');
const dataDir = path.join(data, 'Jarvis', 'Data');
fs.mkdirSync(dataDir, { recursive: true });
const CONFIG = path.join(dataDir, 'settings.json');
fs.writeFileSync(CONFIG, JSON.stringify({
  provider: 'anthropic', model: 'claude-sonnet-5-5', voice: true, look: 'sarah', allowActions: false,
  liveVoice: 'Charon', liveModel: 'gemini-3.8-live', speechLang: 'en-US',
  replies: 'voice', tts: 'gemini', studioSpeak: 'full', studioVoices: { sarah: 'v1' },
  fishModel: 'old-model', geminiModel: 'old-tts-model', geminiVoices: { sarah: 'Zephyr' },
  fishVoice: 'old', geminiVoice: 'old', studioVoice: 'old', fishKeySaved: true, geminiKeySaved: true,
  secondBrain: { root: home, raw: '', context: '', research: '', projects: '', agents: '' },
}));
// A testable secret store (the test-file store on macOS with JARVIS_DATA_DIR, DPAPI on Windows). Linux uses the
// desktop keyring, which CI doesn't have, so the secret assertions are skipped there.
const secretStore = process.platform === 'linux' ? null : createSecrets({ platform: process.platform, hands: '', dataDir });
if (secretStore) {
  await secretStore.set('fish-audio', 'sk-fish-OLD');
  await secretStore.set('gemini-tts', 'sk-tts-OLD');
  await secretStore.set('mcp-keep-test', 'kept-secret');
}

const env = { ...process.env, HOME: home, USERPROFILE: home, JARVIS_DATA_DIR: data };
for (const k of Object.keys(env)) if (/_API_KEY$|^JARVIS_HANDS$|^JARVIS_AGENT$/.test(k)) delete env[k];
const child = spawn(process.execPath, [SIDEKICK], { env, stdio: ['pipe', 'pipe', 'pipe'] });
const out = [], waiters = [];
let buf = '', err = '';
child.stderr.on('data', (d) => { err += d; });
child.stdout.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    let m; try { m = JSON.parse(line); } catch { continue; }
    out.push(m);
    for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); }
  }
});
const send = (m) => child.stdin.write(`${JSON.stringify(m)}\n`);
const next = (pred, what, from = out.length, ms = 15000) => {
  const seen = out.slice(from).find(pred);
  if (seen) return Promise.resolve(seen);
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timed out waiting for ${what}\nstderr:\n${err.slice(-2000)}`)), ms);
    waiters.push({ pred, res: (m) => { clearTimeout(t); res(m); } });
  });
};
const isState = (m) => m.type === 'onboard' && m.msg?.kind === 'state';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await sleep(50); }
}
const hello = async () => { const from = out.length; send({ type: 'ob_hello' }); return (await next(isState, 'ob_hello state', from)).msg; };

try {
  await next((m) => m.type === 'onboarding', 'onboarding on first run');
  const st = await hello();
  // Old voice output state is gone; Live mode stays with its voice catalog.
  for (const k of ['replies', 'tts', 'fishKey', 'geminiKey', 'fishModel', 'fishModels', 'geminiModel', 'geminiModels', 'geminiVoice', 'geminiVoices', 'geminiShared', 'studio']) {
    assert.ok(!(k in st), `old state field ${k} is gone`);
  }
  assert.equal(st.voiceMode, 'classic');
  assert.equal(st.liveVoice, 'Charon', 'the saved Live voice is kept');
  assert.equal(st.liveVoices.length, 30, 'the setup guide gets the Live voices');
  assert.equal(st.look, 'sarah');
  // Old settings are stripped and saved, with unrelated settings kept.
  await until(() => { try { const c = JSON.parse(fs.readFileSync(CONFIG, 'utf8')); return !('replies' in c) && c; } catch { return null; } }, 'cleaned settings.json');
  const c = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  for (const k of ['replies', 'tts', 'studioSpeak', 'studioVoices', 'fishModel', 'geminiModel', 'geminiVoices', 'fishVoice', 'geminiVoice', 'studioVoice', 'fishKeySaved', 'geminiKeySaved']) assert.ok(!(k in c), `removed setting ${k} is stripped`);
  assert.equal(c.liveVoice, 'Charon'); assert.equal(c.look, 'sarah'); assert.equal(c.speechLang, 'en-US'); assert.equal(c.allowActions, false);
  // Only the two old TTS secrets are removed; Gemini's AI key and other secrets are never touched.
  if (secretStore) {
    await until(async () => (await secretStore.get('fish-audio')) === null && (await secretStore.get('gemini-tts')) === null, 'old TTS secrets removed', 20000);
    assert.equal(await secretStore.get('mcp-keep-test'), 'kept-secret');
  }
  // Choosing the Live voice still works.
  send({ type: 'ob_livevoice', voice: 'Puck' });
  const picked = await next((m) => isState(m) && m.msg.liveVoice === 'Puck', 'Live voice pick');
  assert.equal(picked.msg.liveVoice, 'Puck');
  await until(() => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).liveVoice === 'Puck'; } catch { return false; } }, 'Live voice saved');
  // Removed voice-provider messages are ignored (no state change, no secrets written).
  const before = out.length;
  for (const m of [{ type: 'ob_replies', mode: 'voice' }, { type: 'ob_tts', provider: 'fish' }, { type: 'ob_fishkey', key: 'sk-fish-NEW-12345678' }, { type: 'ob_geminikey', key: 'sk-gemini-NEW-12345678' }, { type: 'ob_studiovoice', voice: 'x' }, { type: 'ob_studiocheck' }]) send(m);
  await sleep(400);
  assert.equal(out.length, before, 'removed guide messages produce no output');
  if (secretStore) assert.equal(await secretStore.get('gemini-tts'), null, 'removed guide messages write no secrets');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const f of walk(dataDir)) assert.ok(!fs.readFileSync(f, 'latin1').includes('NEW-12345678'), `no new voice key written in ${f}`);
  assert.equal(JSON.parse(fs.readFileSync(CONFIG, 'utf8')).liveVoice, 'Puck', 'other settings unchanged');
} finally {
  child.stdin.end(); child.kill(); await new Promise((r) => (child.exitCode != null ? r() : child.once('exit', r)));
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('voice removal tests: passed');
