import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARICEL, NOW, makeRuntime, makeApp } from './helpers.js';
import { createActions } from '../src/store/actions.js';
import * as sel from '../src/store/selectors.js';
import { HELE, HEARTBEAT } from '../src/config/thresholds.js';
import { anonymise, decide, detectLanguage, detectRefusal } from '../src/lib/hele.js';
import { DANGER_LABELS, DANGER_TEXT, HANDOFF, HELE_KB, REFUSAL_TEXT, UNKNOWN_TEXT } from '../src/sim/heleKb.js';
import { replyFor } from '../src/store/hele.js';
import { BEAT_MAX_PER_PACKET, PACKET_LENGTH, decodeBeatEvents, encodeBeatEvents } from '../src/lib/packets.js';
import { beatPackets, planBeltCheck } from '../src/sim/deviceSim.js';
import { createRng } from '../src/sim/prng.js';
import { buildClip, clipLengthMs, createHeartbeatPlayer, soundSchedule } from '../src/lib/heartbeat.js';

const instant = async () => {};
const as = (id = MARICEL) => {
  const rt = makeRuntime();
  rt.auth.signInAs(id);
  return rt;
};
const viewer = (rt) => sel.viewerOf(rt.state());
const ask = (text, lang = 'en') => decide(text, { entries: HELE_KB, lang, minScore: HELE.minScore });
const BANNED = /\b(demo|sample|simulated|fake|mock|dummy|placeholder|test data|lorem ipsum|coming soon|tbd)\b/i;

// ---------- The six danger signs (PAT-A-04) ----------

const DANGER = [
  ['heavy_bleeding', 'I am bleeding heavily'],
  ['heavy_bleeding', 'Dumudugo ako nang malakas'],
  ['heavy_bleeding', 'may dugo sa pwerta ko'],
  ['no_baby_movement', "my baby is not moving"],
  ['no_baby_movement', 'hindi ko maramdaman si baby'],
  ['no_baby_movement', 'di gumagalaw ang baby ko'],
  ['severe_headache_blurred_vision', 'I have a severe headache and my vision is blurry'],
  ['severe_headache_blurred_vision', 'sobrang sakit ng ulo ko at malabo ang paningin'],
];

for (const [sign, text] of DANGER) {
  test(`danger sign ${sign}: "${text}"`, () => {
    const decision = ask(text);
    assert.equal(decision.kind, 'danger');
    assert.equal(decision.sign, sign);
    assert.equal(decision.flagged, true);
  });
}

test('every danger sign has a label and a reply in both languages that carries the urgent action', () => {
  for (const sign of Object.keys(DANGER_LABELS)) {
    for (const lang of ['en', 'fil']) {
      const reply = replyFor({ kind: 'danger', sign, lang });
      assert.equal(reply.handoff, 'urgent');
      assert.ok(reply.text.includes(DANGER_LABELS[sign][lang]));
      assert.ok(reply.text.includes(DANGER_TEXT.action[lang]));
    }
  }
  assert.equal(Object.keys(DANGER_LABELS).length, 6);
});

test('questions that only look alike are not danger signs', () => {
  for (const text of ['Bakit hindi gumagana ang Check now?', 'How do I pair my belt?', 'Is it normal to feel the baby move at night?', 'What can I do about heartburn?', 'Anong vitamins ang puwede?']) {
    assert.notEqual(ask(text).kind, 'danger', text);
  }
});

// ---------- Refusals (PAT-A-03) ----------

test('questions about her own readings, medicine and diagnosis are refused politely with a handoff', () => {
  for (const [text, refusal] of [
    ['Ano ang ibig sabihin ng reading ko?', 'own_readings'],
    ['Is my baby heart rate normal today?', 'own_readings'],
  ]) {
    const decision = ask(text);
    assert.equal(decision.kind, 'refusal', text);
    assert.equal(decision.refusal, refusal, text);
    assert.equal(replyFor(decision).handoff, 'both');
  }
  assert.ok(detectRefusal('what dose of paracetamol should I take'));
  for (const refusal of ['own_readings', 'medicine', 'diagnosis']) assert.ok(REFUSAL_TEXT[refusal].en && REFUSAL_TEXT[refusal].fil);
});

// ---------- Knowledge base ----------

test('every chip question reaches its own entry in English and Filipino and is never a danger sign', () => {
  for (const entry of HELE_KB.filter((e) => e.chip)) {
    for (const lang of ['en', 'fil']) {
      const decision = ask(entry.question[lang], lang);
      assert.equal(decision.entry?.id, entry.id, `${lang}: ${entry.question[lang]}`);
      assert.equal(decision.kind === 'answer' || decision.kind === 'smalltalk', true);
    }
  }
});

test('Taglish questions are answered', () => {
  assert.equal(ask('Paano ko i-pair yung belt ko?').entry?.id, 'pairing');
  assert.equal(ask('ano ang pwede kong kainin kasi buntis ako, healthy ba ang rice?').entry?.id, 'healthy-eating');
  assert.equal(ask('masakit likod ko, anong gagawin ko?').entry?.id, 'back-pain');
});

test('an unknown question gets a polite handoff, not a guess', () => {
  const decision = ask('Who won the basketball game last night?');
  assert.equal(decision.kind, 'unknown');
  const reply = replyFor({ ...decision, lang: 'en' });
  assert.equal(reply.text, UNKNOWN_TEXT.en);
  assert.equal(reply.handoff, 'both');
});

test('the knowledge base has both languages everywhere, a handoff line on answers, and no banned wording', () => {
  assert.ok(HELE_KB.length >= 30);
  const ids = new Set();
  for (const entry of HELE_KB) {
    assert.ok(!ids.has(entry.id));
    ids.add(entry.id);
    assert.ok(['pregnancy', 'app', 'smalltalk'].includes(entry.area));
    for (const lang of ['en', 'fil']) {
      assert.ok(entry.answer[lang]?.length > 10, `${entry.id} ${lang}`);
      assert.ok(!BANNED.test(entry.answer[lang]), entry.id);
      if (entry.chip) assert.ok(entry.question[lang]);
    }
    assert.ok(entry.terms.length > 0);
  }
  for (const group of [HANDOFF.care, HANDOFF.help, UNKNOWN_TEXT, REFUSAL_TEXT.own_readings, DANGER_TEXT.intro, DANGER_TEXT.action]) {
    assert.ok(group.en && group.fil);
  }
  assert.ok(replyFor({ kind: 'answer', entry: HELE_KB.find((e) => e.id === 'heartburn'), lang: 'en' }).text.includes(HANDOFF.care.en));
  assert.equal(replyFor({ kind: 'smalltalk', entry: HELE_KB.find((e) => e.id === 'thanks'), lang: 'en' }).handoff, 'none');
});

test('language is told from the question, with the app language as the fallback', () => {
  assert.equal(detectLanguage('Ano ang dapat kong kainin ngayon', 'en'), 'fil');
  assert.equal(detectLanguage('What should I eat today', 'fil'), 'en');
  assert.equal(detectLanguage('12345', 'fil'), 'fil');
});

test('a question is kept without her name, numbers or addresses of contact', () => {
  const kept = anonymise('Hi, I am Maricel, call me at 0917 555 0142 or maricel@example.com');
  assert.ok(!/0917|555|@example/.test(kept));
});

// ---------- The service ----------

test('Hele answers a patient, puts the exchange on her own thread and nobody else sees it', async () => {
  const rt = as();
  const actions = createActions(rt, { delay: instant });
  const result = await actions.hele_chat({ text: 'What can I do about heartburn?', lang: 'en' });
  assert.equal(result.ok, true);
  const thread = sel.heleThreadOf(rt.state(), viewer(rt));
  assert.equal(thread.length, 2);
  assert.equal(thread[0].role, 'user');
  assert.equal(thread[1].entry_id, 'heartburn');
  rt.auth.signInAs('shiela-marie-aguila');
  assert.deepEqual(sel.heleThreadOf(rt.state(), viewer(rt)), []);
});

test('Hele is for patients only, and empty or over-long questions are refused', async () => {
  const barangay = createActions(as('lourdes-magpantay'), { delay: instant });
  assert.deepEqual(await barangay.hele_chat({ text: 'hello', lang: 'en' }), { ok: false, error: 'not_allowed' });
  assert.deepEqual(barangay.hele_faq('pregnancy', 'en'), []);
  const actions = createActions(as(), { delay: instant });
  assert.deepEqual(await actions.hele_chat({ text: '   ', lang: 'en' }), { ok: false, error: 'empty' });
  assert.deepEqual(await actions.hele_chat({ text: 'x'.repeat(HELE.questionMax + 1), lang: 'en' }), { ok: false, error: 'tooLong' });
  assert.ok(actions.hele_faq('app', 'fil').length > 3);
});

test('a danger sign question gets the urgent reply with the SOS and barangay hand-off, not the normal answer', async () => {
  const rt = as();
  const actions = createActions(rt, { delay: instant });
  const { reply } = await actions.hele_chat({ text: 'Dumudugo ako nang malakas at hindi ko maramdaman si baby', lang: 'en' });
  assert.equal(reply.kind, 'danger');
  assert.equal(reply.handoff, 'urgent');
  assert.equal(reply.entry_id, null);
});

test('Hele works with the connection off, and then keeps nothing', async () => {
  const rt = as();
  rt.profile.setHeleLogging(true);
  const before = rt.db().hele_messages.length;
  rt.core.commit([{ op: 'meta', patch: { connection: 'offline' } }]);
  const actions = createActions(rt, { delay: instant });
  const result = await actions.hele_chat({ text: 'How do I pair my belt?', lang: 'en' });
  assert.equal(result.ok, true);
  assert.equal(result.reply.entry_id, 'pairing');
  assert.equal(rt.db().hele_messages.length, before);
});

test('questions are kept only with her consent, online, and without her profile id', async () => {
  const rt = as();
  const actions = createActions(rt, { delay: instant });
  const before = rt.db().hele_messages.length;
  await actions.hele_chat({ text: 'What can I do about heartburn?', lang: 'en' });
  assert.equal(rt.db().hele_messages.length, before, 'no consent, nothing kept');
  rt.profile.setHeleLogging(true);
  await actions.hele_chat({ text: 'I am bleeding heavily', lang: 'en' });
  const kept = rt.db().hele_messages.slice(before);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].profile_id, null);
  assert.equal(kept[0].flagged_emergency, true);
  rt.profile.setHeleLogging(false);
  await actions.hele_chat({ text: 'What vitamins can I take?', lang: 'en' });
  assert.equal(rt.db().hele_messages.length, before + 1);
});

test('the thread keeps at most historyMax messages', async () => {
  const rt = as();
  const actions = createActions(rt, { delay: instant });
  for (let i = 0; i < HELE.historyMax; i += 1) await actions.hele_chat({ text: 'thank you', lang: 'en' });
  assert.equal(sel.heleThreadOf(rt.state(), viewer(rt)).length, HELE.historyMax);
});

// ---------- Beat events and the heartbeat sound ----------

test('Beat Events packets round-trip, fit the 20-byte payload and refuse bad input', () => {
  const offsets = [120, 610, 1100, 1590, 2080, 2570];
  const bytes = encodeBeatEvents({ windowSeq: 70000, offsetsMs: offsets });
  assert.equal(bytes.length, PACKET_LENGTH.beatEventsHeader + offsets.length * 2);
  assert.ok(bytes.length + 1 <= 20);
  assert.deepEqual(decodeBeatEvents(bytes), { type: 1, windowSeq: 70000, count: 6, offsetsMs: offsets });
  assert.throws(() => decodeBeatEvents(bytes.slice(0, 5)), RangeError);
  assert.throws(() => encodeBeatEvents({ windowSeq: 1, offsetsMs: new Array(BEAT_MAX_PER_PACKET + 1).fill(1) }));
  const wrongType = Uint8Array.from(bytes);
  wrongType[0] = 9;
  assert.throws(() => decodeBeatEvents(wrongType), RangeError);
});

test('the belt sends beat times for each valid window, at the window rate, and never audio', () => {
  const packets = beatPackets({ windowSeq: 5, fhr: 140, windowMs: 4000, rng: createRng(1) });
  const times = packets.flatMap((bytes) => decodeBeatEvents(bytes).offsetsMs);
  assert.ok(times.length >= 8 && times.length <= 11, `beats in 4 s at 140 bpm: ${times.length}`);
  assert.ok(times.every((t, i) => t >= 0 && t < 4000 && (i === 0 || t > times[i - 1])));
  for (const bytes of packets) assert.ok(bytes.length <= PACKET_LENGTH.beatEventsMax);
  const plan = planBeltCheck({ serial: 'NLB-2026-0412', firstSeq: 7, sessionId: 3, startMs: NOW, durationS: 40 });
  assert.ok(plan.steps.some((s) => s.kind === 'beats'));
});

test('a finished check puts its beats in the live check, from valid windows only', () => {
  const app = makeApp();
  app.bridge.startCheck(MARICEL);
  app.sched.advance(130 * 1000);
  const live = app.state().live.check;
  assert.equal(live.phase, 'complete');
  assert.ok(Array.isArray(live.beats) && live.beats.length > 5, 'beats kept');
  assert.ok(live.beats.every((ms, i) => i === 0 || ms >= live.beats[i - 1]));
  assert.ok(live.beats.at(-1) < HEARTBEAT.maxSeconds * 1000);
});

test('the clip uses valid windows only, drops the mother\'s own heartbeat and stops at the cap', () => {
  const ok = (seq) => ({ device_seq: seq, fhr_bpm: 140, flags: 0, maternal_match: false });
  const beats = new Map([[1, [100, 600]], [2, [100]], [3, [100]], [4, [100]], [5, [100]]]);
  const windows = [ok(1), { ...ok(2), flags: 0x01 }, { ...ok(3), maternal_match: true }, ok(4), ok(5)];
  const clip = buildClip({ windows, beats, windowMs: 4000, maxMs: 12000 });
  assert.deepEqual(clip, [100, 600, 4100, 8100]);
  assert.deepEqual(buildClip({ windows: [ok(1), ok(4), ok(5)], beats, windowMs: 4000, maxMs: 5000 }), [100, 600, 4100]);
  assert.deepEqual(buildClip({ windows: [], beats, windowMs: 4000 }), []);
});

test('each beat is a lub and a softer dub, and the clip has a length', () => {
  const parts = soundSchedule([0, 500]);
  assert.deepEqual(parts.map((p) => p.kind), ['lub', 'dub', 'lub', 'dub']);
  assert.ok(parts[1].peak < parts[0].peak && parts[1].at > parts[0].at);
  assert.equal(clipLengthMs([]), 0);
  assert.ok(clipLengthMs([0, 500]) > 500);
});

function fakeAudio() {
  const log = { oscillators: 0, started: 0, closed: false };
  class Param {
    setValueAtTime() {}
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
    set value(v) { log.master = v; }
  }
  class Node { connect() {} disconnect() {} }
  class Context {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = new Node(); }
    createGain() { return Object.assign(new Node(), { gain: new Param() }); }
    createOscillator() {
      log.oscillators += 1;
      return Object.assign(new Node(), { frequency: new Param(), start() { log.started += 1; }, stop() {} });
    }
  }
  return { Context, log };
}

test('the player makes the sound with Web Audio, ends by itself and can be stopped; without Web Audio it says so', () => {
  const { Context, log } = fakeAudio();
  const timers = [];
  const player = createHeartbeatPlayer({ AudioContext: Context, setTimeout: (fn, ms) => timers.push({ fn, ms }) && timers.length, clearTimeout: () => {} });
  let ended = 0;
  const handle = player.play([0, 500, 1000], { onEnd: () => { ended += 1; } });
  assert.ok(handle.durationMs > 1000);
  assert.equal(log.oscillators, 3 * 2 * 2, 'two sounds a beat, each with its upper partner');
  assert.equal(log.started, log.oscillators);
  timers[0].fn();
  assert.equal(ended, 1);
  const second = player.play([0], { onEnd: () => { ended += 1; } });
  second.stop();
  second.stop();
  assert.equal(ended, 2, 'stop ends it once');
  assert.equal(player.play([], {}), null);
  assert.equal(createHeartbeatPlayer({ AudioContext: undefined }).play([0]), null);
});
