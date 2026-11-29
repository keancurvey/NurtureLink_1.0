// The video call between a patient and her assigned midwife (VID-01 to VID-09, PAT-C-05): the video_token function of spec 7.4 and what
// happens in the room. A room belongs to one confirmed teleconsultation. Only the patient it is for and the assigned midwife are given a
// join token, and only inside the call window (10 minutes before to 60 minutes after the time). The room, its tokens and who is in it
// are what the video service would hold, so they live in `live.calls` and are never stored: a reload empties the room. Screens reach
// these through the wrappers in actions.js; replacing them with calls to a real backend is the only change needed to go live.
import { TIMING, VIDEO } from '../config/thresholds.js';
import { canJoinCall } from '../lib/permissions.js';
import { crossesWarning, endOps, participantMinutes, roomState, tokenExpiry, validateCallNotes, weakSpellMs } from '../lib/video.js';
import { byId } from './ops.js';
import { viewerOf } from './selectors.js';

export function createVideo({ store, core, now = Date.now, random = Math.random }) {
  const state = () => store.getState();
  const account = () => {
    const viewer = viewerOf(state());
    return viewer?.active ? viewer : null;
  };
  const callsNow = () => state().live.calls ?? {};
  const fail = (error, extra) => ({ ok: false, error, ...extra });
  const writeCalls = (calls) => store.dispatch({ type: 'live', patch: { calls } });
  const writeCall = (id, call) => writeCalls({ ...callsNow(), [id]: call });
  const newCall = (appointment) => ({ room: `room_${appointment.id}`, created_at: now(), participants: {}, quality: {}, failed: {}, tokens: {}, recording: null });
  const activeSupers = () => state().db.profiles.filter((p) => p.role === 'super' && p.active);

  /** The common start of an action: { me, apt, room, call } or { error }. A third account is refused here (VID-02). */
  function start(appointmentId, { needsConnection = false } = {}) {
    const me = account();
    if (!me) return { error: 'not_allowed' };
    const apt = byId(state().db.appointments).get(appointmentId);
    if (!apt || apt.type !== 'teleconsult') return { error: 'not_found' };
    if (!canJoinCall(me, apt)) return { error: 'not_allowed' };
    if (needsConnection && !core.isOnline()) return { error: 'offline' };
    return { me, apt, room: roomState(apt, now()), call: callsNow()[apt.id] ?? null };
  }
  /** An error for a room that is not open: not yet (with the time it opens), or closed. */
  const notOpen = (room) => (room.state === 'open' ? null : room.state === 'early' ? fail('too_early', { opens: room.opens }) : room.state === 'unavailable' ? fail('not_found') : fail('closed'));

  /** The month's usage grows by the minutes people spent in a call; crossing the warning line tells the super accounts (VID-09). */
  function addUsage(minutes) {
    if (minutes <= 0) return;
    const { used, limit } = state().meta.video_usage;
    const next = used + minutes;
    core.commit([{ op: 'meta', patch: { video_usage: { used: next, limit } } }]);
    if (crossesWarning(used, next, limit)) core.sendPush(activeSupers().map((p) => p.id), 'video_usage_warning', { used: next, limit });
  }

  /** People leave the room: their minutes are counted, and a recording stops with the first to go. */
  function removeParticipants(id, ids) {
    const call = callsNow()[id];
    if (!call) return;
    const leaving = ids.filter((who) => call.participants[who]);
    if (leaving.length === 0) return;
    const at = now();
    const participants = { ...call.participants };
    let minutes = 0;
    for (const who of leaving) {
      minutes += participantMinutes(participants[who].joined_at, at);
      delete participants[who];
    }
    writeCall(id, { ...call, participants, recording: null });
    addUsage(minutes);
  }

  /** The room is closed (VID-07): everyone is out and the room is gone. */
  function closeRoom(id) {
    const call = callsNow()[id];
    if (!call) return;
    removeParticipants(id, Object.keys(call.participants));
    const { [id]: gone, ...rest } = callsNow();
    writeCalls(rest);
    return gone;
  }

  return {
    /**
     * Edge function video_token: a short-lived join token for the patient or the assigned midwife, only inside the call window. Creates
     * the room on the first request (VID-01). Answers { ok, token, room, expires_at } or { ok: false, error } with error one of
     * not_allowed, not_found, offline, too_early (with `opens`) or closed.
     */
    token(appointmentId) {
      const found = start(appointmentId, { needsConnection: true });
      if (found.error) return fail(found.error);
      const closed = notOpen(found.room);
      if (closed) return closed;
      const call = found.call ?? newCall(found.apt);
      const token = `vt_${now().toString(36)}${Math.floor(random() * 36 ** 6).toString(36)}`;
      const expires_at = tokenExpiry(now(), found.room.closes);
      writeCall(found.apt.id, { ...call, tokens: { ...call.tokens, [token]: { profile_id: found.me.id, expires_at } } });
      return { ok: true, token, room: call.room, expires_at };
    },

    /**
     * Join the room with a token: { appointment_id, token, mic, camera }. A token works once, for the account it was issued to. Answers
     * { ok } or { ok: false, error } with error one of not_allowed, not_found, offline, too_early, closed, token or connect_failed.
     */
    join({ appointment_id, token, mic = true, camera = true } = {}) {
      const found = start(appointment_id, { needsConnection: true });
      if (found.error) return fail(found.error);
      const closed = notOpen(found.room);
      if (closed) return closed;
      const call = found.call;
      const entry = call?.tokens[token];
      if (!entry || entry.profile_id !== found.me.id || entry.expires_at <= now()) return fail('token');
      const { [token]: used, ...tokens } = call.tokens;
      if (call.failed[found.me.id] === 'pending') {
        const { [found.me.id]: once, ...failed } = call.failed;
        writeCall(found.apt.id, { ...call, tokens, failed });
        return fail('connect_failed');
      }
      const { [found.me.id]: cleared, ...failed } = call.failed;
      const already = call.participants[found.me.id];
      writeCall(found.apt.id, { ...call, tokens, failed, participants: { ...call.participants, [found.me.id]: already ?? { joined_at: now(), mic, camera } } });
      return { ok: true };
    },

    /** Leave the room: the minutes are counted and a recording stops. Works without a connection. */
    leave(appointmentId) {
      const found = start(appointmentId);
      if (found.error) return fail(found.error);
      removeParticipants(found.apt.id, [found.me.id]);
      return { ok: true };
    },

    /** The microphone and the camera of the account in the room: { mic, camera }. Camera off is the audio-only mode (VID-04). */
    setMedia(appointmentId, { mic, camera } = {}) {
      const found = start(appointmentId);
      if (found.error) return fail(found.error);
      const mine = found.call?.participants[found.me.id];
      if (!mine) return fail('not_in_call');
      const patch = { ...(typeof mic === 'boolean' ? { mic } : {}), ...(typeof camera === 'boolean' ? { camera } : {}) };
      writeCall(found.apt.id, { ...found.call, participants: { ...found.call.participants, [found.me.id]: { ...mine, ...patch } } });
      return { ok: true };
    },

    /**
     * The midwife asks to record (VID-05): the patient must be in the call to answer. Recording is off until she agrees. Answers { ok } or
     * { ok: false, error } with error one of not_allowed, offline, closed, not_in_call, patient_absent or already.
     */
    requestRecording(appointmentId) {
      const found = start(appointmentId, { needsConnection: true });
      if (found.error) return fail(found.error);
      if (found.me.role !== 'super') return fail('not_allowed');
      const closed = notOpen(found.room);
      if (closed) return closed;
      const call = found.call;
      if (!call?.participants[found.me.id]) return fail('not_in_call');
      if (!call.participants[found.apt.patient_id]) return fail('patient_absent');
      if (call.recording) return fail('already');
      writeCall(found.apt.id, { ...call, recording: { state: 'requested', by: found.me.id, at: now() } });
      return { ok: true };
    },

    /**
     * The patient answers the request (VID-05, VID-08): agreeing starts the recording and keeps her consent (version and time); not now
     * leaves it off. Answers { ok, state } or { ok: false, error } with error one of not_allowed, offline, not_in_call or nothing_asked.
     */
    answerRecording(appointmentId, accept) {
      const found = start(appointmentId, { needsConnection: true });
      if (found.error) return fail(found.error);
      if (found.me.role !== 'patient') return fail('not_allowed');
      const call = found.call;
      if (!call?.participants[found.me.id]) return fail('not_in_call');
      if (call.recording?.state !== 'requested') return fail('nothing_asked');
      const outcome = accept ? 'on' : 'declined';
      writeCall(found.apt.id, { ...call, recording: { ...call.recording, state: outcome, answered_at: now() } });
      if (accept) {
        core.commit([
          {
            op: 'insert',
            table: 'consents',
            row: { id: core.id('con'), profile_id: found.me.id, document: 'video_recording', version: VIDEO.recordingConsentVersion, accepted_at: now(), appointment_id: found.apt.id },
          },
        ]);
      }
      return { ok: true, state: outcome };
    },

    /** Either person stops a recording, or the midwife takes back her request, or dismisses a refusal. */
    stopRecording(appointmentId) {
      const found = start(appointmentId);
      if (found.error) return fail(found.error);
      const call = found.call;
      if (!call?.participants[found.me.id]) return fail('not_in_call');
      if (!call.recording) return { ok: true };
      writeCall(found.apt.id, { ...call, recording: null });
      return { ok: true };
    },

    /**
     * The assigned midwife ends the appointment from the call: the visit is attended, the room closes for everyone, and the 24-hour
     * follow-up chat opens (PAT-C-03, D-02). Answers { ok } or { ok: false, error } with error one of not_allowed, offline, too_early or closed.
     */
    endAppointment(appointmentId) {
      const found = start(appointmentId, { needsConnection: true });
      if (found.error) return fail(found.error);
      if (found.me.role !== 'super') return fail('not_allowed');
      const closed = notOpen(found.room);
      if (closed) return closed;
      const thread = state().db.conversations.find((c) => c.patient_id === found.apt.patient_id && c.kind === 'midwife') ?? null;
      core.commit(endOps(found.apt, thread, now(), core.thresholds().followUpChatHours));
      core.sendPush([found.apt.patient_id], 'follow_up_open', { appointment_id: found.apt.id });
      closeRoom(found.apt.id);
      return { ok: true };
    },

    /**
     * The midwife saves her notes to the appointment record after the call: { notes }. Answers { ok, appointment } or { ok: false, error,
     * errors? } with error one of not_allowed, not_found, offline, not_ended, already_saved or form.
     */
    saveNotes(appointmentId, { notes } = {}) {
      const found = start(appointmentId, { needsConnection: true });
      if (found.error) return fail(found.error);
      if (found.me.role !== 'super') return fail('not_allowed');
      if (found.room.state !== 'ended') return fail('not_ended');
      if (found.apt.notes) return fail('already_saved');
      const checked = validateCallNotes(notes);
      if (!checked.ok) return fail('form', { notes: checked.error });
      core.commit([{ op: 'update', table: 'appointments', id: found.apt.id, patch: { notes: checked.value } }]);
      return { ok: true, appointment: { ...found.apt, notes: checked.value } };
    },

    /**
     * The three call events of the gear (PLAN.md Section 6) for the open call of the signed-in account: 'weak' makes her connection weak
     * for a while (VID-04), 'fail' drops her from the call or makes her next connection fail once (VID-06), 'other' lets the other person join
     * or leave. Answers { ok, joined? } or { ok: false, error }.
     */
    simulate(appointmentId, event) {
      const found = start(appointmentId);
      if (found.error) return fail(found.error);
      const closed = notOpen(found.room);
      if (closed) return closed;
      const call = found.call ?? newCall(found.apt);
      if (event === 'weak') {
        const speed = TIMING[state().meta.timing]?.speed ?? 1;
        writeCall(found.apt.id, { ...call, quality: { ...call.quality, [found.me.id]: now() + weakSpellMs(speed) } });
        return { ok: true };
      }
      if (event === 'fail') {
        const present = Boolean(call.participants[found.me.id]);
        writeCall(found.apt.id, { ...call, failed: { ...call.failed, [found.me.id]: present ? 'dropped' : 'pending' } });
        if (present) removeParticipants(found.apt.id, [found.me.id]);
        return { ok: true };
      }
      if (event === 'other') {
        const otherId = found.me.role === 'patient' ? found.apt.provider_id : found.apt.patient_id;
        const other = otherId ? byId(state().db.profiles).get(otherId) : null;
        if (!other?.active) return fail('not_found');
        if (call.participants[other.id]) {
          removeParticipants(found.apt.id, [other.id]);
          return { ok: true, joined: false };
        }
        writeCall(found.apt.id, { ...call, participants: { ...call.participants, [other.id]: { joined_at: now(), mic: true, camera: true } } });
        return { ok: true, joined: true };
      }
      return fail('not_found');
    },

    /** Rooms expire after the call window and when the appointment ends (VID-07): everyone is out and the room is deleted. Run by the sweep. */
    sweep() {
      let closed = 0;
      for (const id of Object.keys(callsNow())) {
        const apt = byId(state().db.appointments).get(id);
        if (roomState(apt, now()).state !== 'open') {
          closeRoom(id);
          closed += 1;
        }
      }
      return closed;
    },
  };
}
