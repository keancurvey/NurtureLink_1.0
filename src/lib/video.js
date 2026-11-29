// Video call rules (VID-02, VID-04 to VID-07, VID-09). Pure: the call screens turn these answers into text.
import { VIDEO, VIDEO_USAGE } from '../config/thresholds.js';
import { MS_HOUR, MS_MINUTE } from './dates.js';
import { joinState } from './consult.js';

/**
 * Where the call room stands for an appointment: 'early' and 'open' (join allowed only inside the window, VID-02), 'over' (the window
 * has passed and the room is closed, VID-07), 'ended' (the midwife ended the appointment) or 'unavailable' (not a confirmed teleconsultation).
 */
export function roomState(appointment, now) {
  if (!appointment || appointment.type !== 'teleconsult') return { state: 'unavailable' };
  if (appointment.status === 'attended' || appointment.ended_at != null) return { state: 'ended' };
  return joinState(appointment, now);
}

/** A connection is 'weak' while its weak spell lasts and 'good' otherwise (VID-04). */
export const qualityOf = (weakUntil, now) => (weakUntil != null && weakUntil > now ? 'weak' : 'good');

/** How long a weak spell lasts in milliseconds: Quick timing makes it `speed` times shorter. */
export const weakSpellMs = (speed = 1) => Math.round((VIDEO.weakSeconds * 1000) / speed);

/**
 * Who is speaking now. The two sides take the floor in turn, with a pause every fifth turn; nothing is measured, because the app
 * never listens to a microphone. Answers 'patient', 'provider' or null.
 */
export function speakerAt(now) {
  const turn = Math.floor(now / (VIDEO.speakSeconds * 1000));
  if (turn % 5 === 4) return null;
  return turn % 2 === 0 ? 'provider' : 'patient';
}

/** A tile shows "speaking" when its person is the speaker and her microphone is on. */
export const isSpeaking = (role, participant, now) => Boolean(participant) && participant.mic === true && speakerAt(now) === (role === 'patient' ? 'patient' : 'provider');

/** What a participant adds to the month's usage when she leaves: whole participant-minutes, at least one (VID-09). */
export const participantMinutes = (joinedAt, leftAt) => Math.max(1, Math.ceil((leftAt - joinedAt) / MS_MINUTE));

/** The usage meter: { used, limit, percent, warn } with the warning from 80 percent on (VID-09). */
export function usageStatus({ used, limit }, warnAt = VIDEO_USAGE.warnAt) {
  const percent = limit > 0 ? Math.min(100, Math.floor((used / limit) * 100)) : 0;
  return { used, limit, percent, warn: limit > 0 && used >= limit * warnAt };
}

/** Whether adding minutes takes the month's usage across the warning line. */
export const crossesWarning = (before, after, limit, warnAt = VIDEO_USAGE.warnAt) => before < limit * warnAt && after >= limit * warnAt;

/** How long a join token lives: the token time, and never past the end of the call window. */
export const tokenExpiry = (now, closes) => Math.min(now + VIDEO.tokenMinutes * MS_MINUTE, closes);

/**
 * The records an ended appointment changes: the visit is attended and ended now, and the midwife thread stays open for the follow-up
 * hours after it (PAT-C-03, D-02). `thread` is the patient's midwife conversation, or null.
 */
export function endOps(appointment, thread, at, followUpHours) {
  return [
    { op: 'update', table: 'appointments', id: appointment.id, patch: { status: 'attended', ended_at: at } },
    ...(thread ? [{ op: 'update', table: 'conversations', id: thread.id, patch: { unlocked_until: at + followUpHours * MS_HOUR } }] : []),
  ];
}

/** The midwife's notes after the call: at least a few characters and at most VIDEO.notesMax. Answers { ok, value } or { ok: false, error }. */
export function validateCallNotes(text) {
  const value = String(text ?? '').trim();
  if (value.length < VIDEO.notesMin) return { ok: false, error: 'required' };
  if (value.length > VIDEO.notesMax) return { ok: false, error: 'tooLong' };
  return { ok: true, value };
}
