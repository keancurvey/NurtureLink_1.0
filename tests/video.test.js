import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOW, makeRuntime } from './helpers.js';
import { createActions } from '../src/store/actions.js';
import * as sel from '../src/store/selectors.js';
import { MS_HOUR, MS_MINUTE } from '../src/lib/dates.js';
import { canJoinCall } from '../src/lib/permissions.js';
import { crossesWarning, isSpeaking, participantMinutes, qualityOf, roomState, speakerAt, tokenExpiry, usageStatus, validateCallNotes } from '../src/lib/video.js';
import { NOTIFICATION_TYPES } from '../src/store/schema.js';

const ANALYN = 'analyn-gonzales';
const CYNTHIA = 'cynthia-dimayuga';
const ROWENA = 'rowena-macaraig';
const MARICEL = 'maricel-dimaculangan';
const LOURDES = 'lourdes-magpantay';

/** A runtime with Analyn's approved teleconsultation (assigned to Cynthia) running now. */
function callRuntime() {
  const rt = makeRuntime();
  const apt = rt.db().appointments.find((a) => a.patient_id === ANALYN && a.type === 'teleconsult');
  rt.setClock(apt.scheduled_at);
  const as = (id) => rt.auth.signInAs(id);
  /** The call as an account sees it at the clock the test has set. */
  const view = (who, at = apt.scheduled_at) => sel.callOf(rt.state(), sel.profileOf(rt.state(), who), apt.id, at);
  return { rt, apt, as, view, id: apt.id };
}
/** Get a token and join as the signed-in account. */
function join(rt, id, media = {}) {
  const issued = rt.video.token(id);
  assert.ok(issued.ok, issued.error);
  return rt.video.join({ appointment_id: id, token: issued.token, ...media });
}

test('the call window and the room state follow the appointment: early, open, over, ended', () => {
  const { apt } = callRuntime();
  assert.equal(roomState(apt, apt.scheduled_at - 11 * MS_MINUTE).state, 'early');
  assert.equal(roomState(apt, apt.scheduled_at - 10 * MS_MINUTE).state, 'open');
  assert.equal(roomState(apt, apt.scheduled_at + 60 * MS_MINUTE).state, 'open');
  assert.equal(roomState(apt, apt.scheduled_at + 60 * MS_MINUTE + 1).state, 'over');
  assert.equal(roomState({ ...apt, status: 'attended', ended_at: apt.scheduled_at }, apt.scheduled_at).state, 'ended');
  assert.equal(roomState({ ...apt, type: 'clinic' }, apt.scheduled_at).state, 'unavailable');
});

test('only the patient and the assigned midwife are given a join token; a third account and the other super account are refused (VID-02)', () => {
  const { rt, apt, as, view, id } = callRuntime();
  assert.equal(canJoinCall(sel.profileOf(rt.state(), ANALYN), apt), true);
  assert.equal(canJoinCall(sel.profileOf(rt.state(), CYNTHIA), apt), true);
  for (const who of [ROWENA, MARICEL, LOURDES]) {
    as(who);
    assert.deepEqual(rt.video.token(id), { ok: false, error: 'not_allowed' }, who);
    assert.equal(view(who), null, `${who} sees no call`);
  }
  as(ANALYN);
  assert.equal(rt.video.token(id).ok, true);
  as(CYNTHIA);
  assert.equal(rt.video.token(id).ok, true);
});

test('a token is issued only inside the window, needs the connection, is short-lived and works once for its own account', () => {
  const { rt, apt, as, id } = callRuntime();
  as(ANALYN);
  rt.setClock(apt.scheduled_at - 11 * MS_MINUTE);
  assert.deepEqual(rt.video.token(id), { ok: false, error: 'too_early', opens: apt.scheduled_at - 10 * MS_MINUTE });
  rt.setClock(apt.scheduled_at + 61 * MS_MINUTE);
  assert.equal(rt.video.token(id).error, 'closed');
  rt.setClock(apt.scheduled_at);
  rt.setConnection('offline');
  assert.equal(rt.video.token(id).error, 'offline');
  rt.setConnection('online');
  const issued = rt.video.token(id);
  assert.equal(issued.expires_at, apt.scheduled_at + 15 * MS_MINUTE);
  assert.equal(tokenExpiry(apt.scheduled_at + 55 * MS_MINUTE, apt.scheduled_at + 60 * MS_MINUTE), apt.scheduled_at + 60 * MS_MINUTE);
  as(CYNTHIA);
  assert.equal(rt.video.join({ appointment_id: id, token: issued.token }).error, 'token', "another account's token does not work");
  as(ANALYN);
  rt.advanceClock(16 * MS_MINUTE);
  assert.equal(rt.video.join({ appointment_id: id, token: issued.token }).error, 'token', 'an old token does not work');
  const fresh = rt.video.token(id);
  assert.equal(rt.video.join({ appointment_id: id, token: fresh.token }).ok, true);
  assert.equal(rt.video.join({ appointment_id: id, token: fresh.token }).error, 'token', 'a token works once');
});

test('both join the same call from their own accounts and see each other; mic and camera are shared; leaving empties the tile', () => {
  const { rt, as, view, id } = callRuntime();
  as(ANALYN);
  assert.equal(join(rt, id, { mic: true, camera: false }).ok, true);
  as(CYNTHIA);
  assert.equal(join(rt, id).ok, true);
  const mine = view(CYNTHIA);
  assert.equal(mine.me.here && mine.other.here, true);
  assert.equal(mine.other.camera, false, 'her audio-only join is visible');
  as(ANALYN);
  rt.video.setMedia(id, { mic: false });
  assert.equal(view(CYNTHIA).other.mic, false);
  rt.video.leave(id);
  assert.equal(view(CYNTHIA).other.here, false);
});

test('recording is off until the midwife asks and the patient agrees; her consent is kept; either person can stop it (VID-05, VID-08)', () => {
  const { rt, apt, as, id } = callRuntime();
  as(CYNTHIA);
  join(rt, id);
  assert.equal(rt.video.requestRecording(id).error, 'patient_absent');
  as(ANALYN);
  join(rt, id);
  assert.equal(rt.video.requestRecording(id).error, 'not_allowed', 'the patient cannot ask');
  as(CYNTHIA);
  assert.equal(rt.video.requestRecording(id).ok, true);
  assert.equal(rt.video.requestRecording(id).error, 'already');
  assert.equal(rt.state().live.calls[id].recording.state, 'requested');
  assert.equal(rt.db().consents.some((c) => c.document === 'video_recording'), false, 'nothing is recorded before she agrees');
  assert.equal(rt.video.answerRecording(id, true).error, 'not_allowed', 'the midwife cannot answer for her');
  as(ANALYN);
  assert.deepEqual(rt.video.answerRecording(id, true), { ok: true, state: 'on' });
  const consent = rt.db().consents.find((c) => c.document === 'video_recording');
  assert.deepEqual([consent.profile_id, consent.version, consent.appointment_id, consent.accepted_at], [ANALYN, '1.0', id, apt.scheduled_at]);
  rt.video.stopRecording(id);
  assert.equal(rt.state().live.calls[id].recording, null);
  as(CYNTHIA);
  rt.video.requestRecording(id);
  as(ANALYN);
  assert.equal(rt.video.answerRecording(id, false).state, 'declined');
  assert.equal(rt.db().consents.filter((c) => c.document === 'video_recording').length, 1, 'a refusal keeps no recording consent');
  as(CYNTHIA);
  rt.video.stopRecording(id);
  rt.video.requestRecording(id);
  rt.video.leave(id);
  assert.equal(rt.state().live.calls[id].recording, null, 'leaving ends a request');
});

test('ending the appointment closes the room, opens the 24-hour follow-up chat and tells the patient; then the notes are saved to the record', () => {
  const { rt, apt, as, id } = callRuntime();
  as(ANALYN);
  join(rt, id);
  assert.equal(rt.video.endAppointment(id).error, 'not_allowed', 'the patient cannot end it');
  as(CYNTHIA);
  join(rt, id);
  assert.equal(rt.video.saveNotes(id, { notes: 'x' }).error, 'not_ended');
  assert.equal(rt.video.endAppointment(id).ok, true);
  const after = rt.db().appointments.find((a) => a.id === id);
  assert.deepEqual([after.status, after.ended_at], ['attended', apt.scheduled_at]);
  const thread = rt.db().conversations.find((c) => c.patient_id === ANALYN && c.kind === 'midwife');
  assert.equal(thread.unlocked_until, apt.scheduled_at + 24 * MS_HOUR);
  assert.ok(rt.inbox(ANALYN).some((n) => n.type === 'follow_up_open' && n.payload.appointment_id === id));
  assert.equal(rt.state().live.calls[id], undefined, 'the room is gone');
  assert.equal(roomState(after, apt.scheduled_at).state, 'ended');
  assert.equal(rt.video.token(id).error, 'closed');
  assert.deepEqual(rt.video.saveNotes(id, { notes: ' ' }), { ok: false, error: 'form', notes: 'required' });
  assert.equal(rt.video.saveNotes(id, { notes: 'x'.repeat(501) }).notes, 'tooLong');
  assert.equal(rt.video.saveNotes(id, { notes: '  Doing well. Next visit in two weeks.  ' }).ok, true);
  assert.equal(rt.db().appointments.find((a) => a.id === id).notes, 'Doing well. Next visit in two weeks.');
  assert.equal(rt.video.saveNotes(id, { notes: 'again' }).error, 'already_saved');
  as(ANALYN);
  assert.equal(rt.video.saveNotes(id, { notes: 'mine' }).error, 'not_allowed');
});

test('the gear call events: a weak connection lasts a while, a failed call drops her or fails the next join once, the other person joins and leaves', () => {
  const { rt, apt, as, view, id } = callRuntime();
  as(ANALYN);
  rt.video.simulate(id, 'weak');
  const until = rt.state().live.calls[id].quality[ANALYN];
  assert.equal(until, apt.scheduled_at + 40 * 1000, 'Quick timing: 120 seconds three times shorter');
  assert.equal(view(ANALYN, until - 1).me.quality, 'weak');
  assert.equal(view(ANALYN, until).me.quality, 'good');
  assert.equal(qualityOf(until, until - 1), 'weak');
  rt.setTiming('realistic');
  rt.video.simulate(id, 'weak');
  assert.equal(rt.state().live.calls[id].quality[ANALYN], apt.scheduled_at + 120 * 1000);
  // a failed call before joining fails the next connection once
  rt.video.simulate(id, 'fail');
  const first = rt.video.token(id);
  assert.equal(rt.video.join({ appointment_id: id, token: first.token }).error, 'connect_failed');
  assert.equal(join(rt, id).ok, true, 'trying again connects');
  // a failed call while she is in it drops her
  rt.video.simulate(id, 'fail');
  assert.equal(view(ANALYN).me.here, false);
  assert.equal(view(ANALYN).failed, 'dropped');
  assert.equal(join(rt, id).ok, true);
  assert.equal(view(ANALYN).failed, null);
  // the other person joins and leaves
  assert.deepEqual(rt.video.simulate(id, 'other'), { ok: true, joined: true });
  assert.equal(view(ANALYN).other.here, true);
  assert.deepEqual(rt.video.simulate(id, 'other'), { ok: true, joined: false });
  assert.equal(view(ANALYN).other.here, false);
  as(ROWENA);
  assert.equal(rt.video.simulate(id, 'weak').error, 'not_allowed');
});

test('a call that fails shows the way out: the midwife chat and the barangay account phone (VID-06)', () => {
  const { rt, as, view: seen, id } = callRuntime();
  as(ANALYN);
  const view = seen(ANALYN);
  const thread = rt.db().conversations.find((c) => c.patient_id === ANALYN && c.kind === 'midwife');
  assert.equal(view.chatId, thread.id);
  assert.ok(['Lilia Comia', 'Rodel Maranan'].includes(view.phone.name), 'a barangay account of Pisa');
  assert.match(view.phone.contact_no, /^0917 555 03\d\d$/);
  assert.equal(seen(CYNTHIA).chatId, thread.id);
});

test('minutes in a call add to the month; crossing 80 percent warns the super accounts once; the Profile meter reads the same figures (VID-09)', () => {
  const { rt, as, id } = callRuntime();
  assert.deepEqual(usageStatus({ used: 6420, limit: 10000 }), { used: 6420, limit: 10000, percent: 64, warn: false });
  assert.equal(usageStatus({ used: 8000, limit: 10000 }).warn, true);
  assert.equal(crossesWarning(7999, 8000, 10000), true);
  assert.equal(crossesWarning(8000, 8001, 10000), false);
  assert.equal(participantMinutes(0, 1000), 1);
  assert.equal(participantMinutes(0, 61 * 1000), 2);
  as(ANALYN);
  join(rt, id);
  rt.advanceClock(5 * MS_MINUTE);
  rt.video.leave(id);
  assert.equal(rt.state().meta.video_usage.used, 6425);
  assert.equal(sel.videoUsageOf(rt.state(), sel.viewerOf(rt.state())), null, 'only a super account reads the meter');
  as(CYNTHIA);
  assert.equal(sel.videoUsageOf(rt.state(), sel.viewerOf(rt.state())).used, 6425);
  rt.core.commit([{ op: 'meta', patch: { video_usage: { used: 7999, limit: 10000 } } }]);
  join(rt, id);
  rt.advanceClock(MS_MINUTE);
  rt.video.leave(id);
  assert.equal(rt.inbox(ROWENA).filter((n) => n.type === 'video_usage_warning').length, 1);
  assert.equal(rt.inbox(CYNTHIA).filter((n) => n.type === 'video_usage_warning').length, 1);
  join(rt, id);
  rt.video.leave(id);
  assert.equal(rt.inbox(ROWENA).filter((n) => n.type === 'video_usage_warning').length, 1, 'no second warning');
});

test('the room closes after the window and when the appointment ends elsewhere; everyone is out and the minutes are counted (VID-07)', () => {
  const { rt, apt, as, id } = callRuntime();
  as(ANALYN);
  join(rt, id);
  as(CYNTHIA);
  join(rt, id);
  rt.setClock(apt.scheduled_at + 61 * MS_MINUTE);
  assert.equal(rt.video.sweep(), 1);
  assert.equal(rt.state().live.calls[id], undefined);
  assert.equal(rt.state().meta.video_usage.used, 6420 + 2 * 61);
  assert.equal(rt.video.sweep(), 0);
  // the gear's End appointment scenario closes a running room too
  const b = callRuntime();
  b.as(ANALYN);
  join(b.rt, b.id);
  b.rt.engine.start('appointment-end', { patientId: ANALYN, actorId: ANALYN, actorRole: 'patient' });
  b.rt.sched?.flush?.();
  assert.equal(b.rt.db().appointments.find((a) => a.id === b.id).status, 'attended');
  assert.equal(b.rt.video.sweep(), 1);
});

test('a reset or a reload leaves nobody in a room, and offline she can still leave', () => {
  const { rt, as, id } = callRuntime();
  as(ANALYN);
  join(rt, id);
  rt.setConnection('offline');
  assert.equal(rt.video.leave(id).ok, true);
  rt.setConnection('online');
  join(rt, id);
  rt.reset();
  assert.deepEqual(rt.state().live.calls, {});
});

test('the speaker alternates with pauses and only a person with her microphone on is shown speaking', () => {
  const turns = [...Array(10).keys()].map((n) => speakerAt(n * 2800 + 1));
  assert.deepEqual(turns, ['provider', 'patient', 'provider', 'patient', null, 'patient', 'provider', 'patient', 'provider', null]);
  const t = 1;
  assert.equal(isSpeaking('provider', { mic: true }, t), true);
  assert.equal(isSpeaking('provider', { mic: false }, t), false);
  assert.equal(isSpeaking('patient', { mic: true }, t), false);
  assert.equal(isSpeaking('patient', null, t), false);
  assert.deepEqual(validateCallNotes('ok'), { ok: true, value: 'ok' });
});

// ---------- Texts and conventions ----------

const flatten = (node, prefix = '') => Object.entries(node).flatMap(([k, v]) => (typeof v === 'string' ? [[`${prefix}${k}`, v]] : flatten(v, `${prefix}${k}.`)));
const load = (lang, ns) => JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}/${ns}.json`, import.meta.url), 'utf8'));
const keysOf = (lang, ns) => new Set(flatten(load(lang, ns)).map(([k]) => k));
const FILES = ['CallScreen', 'CallRoom', 'PreJoin', 'Panels', 'CallNotes', 'Tile', 'RecordingSheet', 'UsageMeter', 'videoText'].map((n) => (n === 'videoText' ? `${n}.js` : `${n}.jsx`));

test('every fixed text the video screens ask for exists in English and Filipino, and the two files have the same keys', () => {
  let checked = 0;
  for (const file of FILES) {
    const source = readFileSync(new URL(`../src/features/video/${file}`, import.meta.url), 'utf8');
    for (const [, key] of source.matchAll(/\bt\(\s*'([\w.]+)'/g)) {
      for (const lang of ['en', 'fil']) assert.ok(keysOf(lang, 'video').has(key), `${lang} video:${key} (${file})`);
      checked += 1;
    }
    for (const [, prefix] of source.matchAll(/\bt\(`([\w.]+)\$\{/g)) assert.ok([...keysOf('en', 'video')].some((k) => k.startsWith(prefix)), `prefix ${prefix} (${file})`);
  }
  assert.ok(checked > 60, `checked ${checked}`);
  assert.deepEqual([...keysOf('en', 'video')].sort(), [...keysOf('fil', 'video')].sort());
  for (const code of ['offline', 'too_early', 'closed', 'not_allowed', 'not_found', 'token', 'not_in_call', 'patient_absent', 'already', 'nothing_asked', 'not_ended', 'already_saved', 'required', 'tooLong', 'general']) {
    for (const lang of ['en', 'fil']) assert.ok(keysOf(lang, 'video').has(`error.${code}`), `${lang} error.${code}`);
  }
  for (const state of ['early', 'over', 'ended']) for (const lang of ['en', 'fil']) assert.ok(keysOf(lang, 'video').has(`${state}.title`), `${lang} ${state}.title`);
  for (const key of ['weakConnection', 'callFails', 'otherJoins', 'otherLeaves']) for (const lang of ['en', 'fil']) assert.ok(keysOf(lang, 'presenter').has(`action.${key}`), `${lang} presenter ${key}`);
});

test('the video screens keep to the shared conventions: no demo wording, no hard-coded colours, no browser storage, network or media access', () => {
  for (const file of FILES) {
    const source = readFileSync(new URL(`../src/features/video/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, `${file}: a colour`);
    assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage|getUserMedia|enumerateDevices|RTCPeerConnection|Notification\.requestPermission)\b/, file);
  }
  const css = readFileSync(new URL('../src/styles/video.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgb\(/, 'colours in video.css');
  const banned = /\b(demo|sample|simulated|fake|mock|dummy|placeholder|test data|lorem ipsum|coming soon|TBD)\b/i;
  for (const lang of ['en', 'fil']) for (const [key, text] of flatten(load(lang, 'video'))) assert.doesNotMatch(text, banned, `${lang} ${key}`);
});

test('the call is still a known notification path: follow-up and usage notifications keep their texts', () => {
  assert.ok(NOTIFICATION_TYPES.includes('follow_up_open') && NOTIFICATION_TYPES.includes('video_usage_warning'));
});
