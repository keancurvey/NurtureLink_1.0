// The heartbeat sound (PAT-H-07, FW-B-17). The belt sends only the times of the beats it detected (Beat Events); the app
// makes the sound itself with the Web Audio API. No audio is ever sent over the link and there are no audio files. The
// sound starts only when the person presses Play, so the browser needs no permission and nothing plays by surprise.
import { DEVICE_DEFAULTS, HEARTBEAT } from '../config/thresholds.js';
import { isValidWindow } from './readings.js';

const WINDOW_MS = DEVICE_DEFAULTS.belt.windowS * 1000;

/**
 * The beats of a check as one short clip: times in milliseconds from the start of the clip. Only valid windows count, so
 * windows discarded for motion, contact or signal, and windows flagged as the mother's own heartbeat, never play. The
 * valid windows are laid one after the other, whatever gaps the check had, and the clip stops at maxMs.
 *   windows  the check's window rows, oldest first: { device_seq, fhr_bpm, flags, maternal_match }
 *   beats    Map (or object) of a window's device_seq to the offsets (ms from the window start) its beats were sent with
 */
export function buildClip({ windows, beats, windowMs = WINDOW_MS, maxMs = HEARTBEAT.maxSeconds * 1000 }) {
  const lookup = beats instanceof Map ? (seq) => beats.get(seq) : (seq) => beats[seq];
  const clip = [];
  let slot = 0;
  for (const window of windows) {
    if (!isValidWindow(window)) continue;
    const offsets = lookup(window.device_seq);
    if (!offsets || offsets.length === 0) continue;
    for (const offset of [...offsets].sort((a, b) => a - b)) {
      const at = slot * windowMs + offset;
      if (at < maxMs) clip.push(at);
    }
    slot += 1;
    if (slot * windowMs >= maxMs) break;
  }
  return clip;
}

/** How long a clip plays, in milliseconds: up to its last beat and a moment for the sound to fade. */
export const clipLengthMs = (clip) => (clip.length === 0 ? 0 : clip[clip.length - 1] + HEARTBEAT.dubDelayMs + 500);

/**
 * Each beat is two soft low sounds, a "lub" and a softer "dub" a moment later: [{ at (s), kind, from (Hz), to (Hz), peak,
 * length (s) }]. A second, higher sound an octave up rides on each so a phone speaker can carry it.
 */
export function soundSchedule(clip, { dubDelayMs = HEARTBEAT.dubDelayMs } = {}) {
  const parts = [];
  for (const ms of clip) {
    const at = ms / 1000;
    parts.push({ at, kind: 'lub', from: 95, to: 55, peak: 1, length: 0.14 });
    parts.push({ at: at + dubDelayMs / 1000, kind: 'dub', from: 80, to: 48, peak: 0.65, length: 0.11 });
  }
  return parts;
}

/**
 * environment is injectable for tests: { AudioContext, setTimeout, clearTimeout }. play(clip, { onEnd }) answers null when
 * the browser cannot make sound or the clip is empty, otherwise { durationMs, stop() }; onEnd runs once, when the clip
 * ends or is stopped.
 */
export function createHeartbeatPlayer(environment = {}) {
  const AudioCtor = 'AudioContext' in environment ? environment.AudioContext : (globalThis.AudioContext ?? globalThis.webkitAudioContext);
  const later = environment.setTimeout ?? globalThis.setTimeout.bind(globalThis);
  const cancel = environment.clearTimeout ?? globalThis.clearTimeout.bind(globalThis);
  let context = null;

  return {
    play(clip, { onEnd = () => {} } = {}) {
      if (!AudioCtor || clip.length === 0) return null;
      let started;
      try {
        context ??= new AudioCtor();
        if (context.state === 'suspended') context.resume?.().catch?.(() => {});
        const master = context.createGain();
        master.gain.value = HEARTBEAT.gain;
        master.connect(context.destination);
        const base = context.currentTime + 0.05;
        const sources = [];
        for (const part of soundSchedule(clip)) {
          for (const [type, multiplier, level] of [['sine', 1, 1], ['triangle', 2, 0.3]]) {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            const start = base + part.at;
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(part.from * multiplier, start);
            oscillator.frequency.exponentialRampToValueAtTime(part.to * multiplier, start + part.length);
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(part.peak * level, start + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.001, start + part.length);
            oscillator.connect(gain);
            gain.connect(master);
            oscillator.start(start);
            oscillator.stop(start + part.length + 0.02);
            sources.push(oscillator);
          }
        }
        started = { master, sources };
      } catch {
        return null;
      }
      let finished = false;
      const durationMs = clipLengthMs(clip);
      let timer = null;
      const finish = () => {
        if (finished) return;
        finished = true;
        cancel(timer);
        onEnd();
      };
      timer = later(finish, durationMs + 80);
      return {
        durationMs,
        stop() {
          if (finished) return;
          for (const source of started.sources) {
            try {
              source.stop();
            } catch {
              /* already ended */
            }
          }
          try {
            started.master.disconnect();
          } catch {
            /* already disconnected */
          }
          finish();
        },
      };
    },
  };
}

/** The one the app uses. */
export const heartbeatPlayer = createHeartbeatPlayer();
