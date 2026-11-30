// Hele AI for a patient (PAT-A-01 to PAT-A-06): the in-process version of the hele_chat edge function. It answers from the
// knowledge base (sim/heleKb.js) with the matcher (lib/hele.js), puts the question and the reply on the visit's thread, and,
// only if she has agreed in Profile, keeps the question without her name. Hele never diagnoses, prescribes or reads her
// own readings. The thread lives in the live part of the store (never stored: a reload or Reset data empties it); what the
// consent allows to be kept goes to hele_messages. Screens reach this through the wrappers in actions.js; replacing them with
// a call to a real edge function is the only change needed to go live. The knowledge base is data of the server, not of a screen.
import { HELE } from '../config/thresholds.js';
import { anonymise, decide } from '../lib/hele.js';
import { DANGER_LABELS, DANGER_TEXT, HANDOFF, HELE_KB, REFUSAL_TEXT, UNKNOWN_TEXT } from '../sim/heleKb.js';
import { heleLoggingOf, viewerOf } from './selectors.js';

/** The text of a reply and what it hands off to: 'urgent' (SOS and the barangay), 'both' (barangay chat or booking) or 'none'. */
export function replyFor(decision) {
  const { lang } = decision;
  if (decision.kind === 'danger') {
    return { text: `${DANGER_TEXT.intro[lang]} ${DANGER_LABELS[decision.sign][lang]}.\n\n${DANGER_TEXT.action[lang]}`, handoff: 'urgent' };
  }
  if (decision.kind === 'refusal') return { text: REFUSAL_TEXT[decision.refusal][lang], handoff: 'both' };
  if (decision.kind === 'smalltalk') return { text: decision.entry.answer[lang], handoff: 'none' };
  if (decision.kind === 'answer') {
    const line = HANDOFF[decision.entry.area === 'app' ? 'help' : 'care'][lang];
    return { text: `${decision.entry.answer[lang]}\n\n${line}`, handoff: 'both' };
  }
  return { text: UNKNOWN_TEXT[lang], handoff: 'both' };
}

export function createHele({ store, core, now = Date.now }) {
  const state = () => store.getState();
  /** The signed-in account, when it is an active patient: Hele is for her only. */
  const patient = () => {
    const viewer = viewerOf(state());
    return viewer && viewer.role === 'patient' && viewer.active ? viewer : null;
  };
  const write = (patientId, messages) =>
    store.dispatch({ type: 'live', patch: { hele: { patient_id: patientId, messages: messages.slice(-HELE.historyMax) } } });

  return {
    /**
     * The suggested questions of one area ('pregnancy' or 'app') in one language: [{ id, question }]. They come from the
     * knowledge base the phone keeps, so they are there with no connection (PAT-A-06).
     */
    faq(area, lang) {
      if (!patient()) return [];
      const language = lang === 'fil' ? 'fil' : 'en';
      return HELE_KB.filter((entry) => entry.area === area && entry.chip).map((entry) => ({ id: entry.id, question: entry.question[language] }));
    },

    /**
     * Ask Hele: { text, lang } where lang is the app language, used when the question's own language cannot be told.
     * Answers { ok, reply } or { ok: false, error: not_allowed | empty | tooLong }. Works with no connection: the answer comes
     * from the knowledge base on the phone; only the keeping of the question needs the connection and her consent.
     */
    chat({ text, lang = 'en' }) {
      const me = patient();
      if (!me) return { ok: false, error: 'not_allowed' };
      const question = String(text ?? '').trim();
      if (!question) return { ok: false, error: 'empty' };
      if (question.length > HELE.questionMax) return { ok: false, error: 'tooLong' };
      const decision = decide(question, { entries: HELE_KB, lang, minScore: HELE.minScore });
      const { text: replyText, handoff } = replyFor(decision);
      const at = now();
      const asked = { id: core.id('hm'), role: 'user', text: question, created_at: at };
      const reply = {
        id: core.id('hm'),
        role: 'hele',
        kind: decision.kind,
        text: replyText,
        lang: decision.lang,
        handoff,
        entry_id: decision.entry?.id ?? null,
        sign: decision.sign ?? null,
        refusal: decision.refusal ?? null,
        created_at: at,
      };
      const live = state().live.hele;
      const before = live && live.patient_id === me.id ? live.messages : [];
      write(me.id, [...before, asked, reply]);
      // Only with her consent (PAT-A-06), only while online, and without her name: nobody can read these back in the app.
      if (heleLoggingOf(state(), me) && core.isOnline()) {
        core.commit([{ op: 'insert', table: 'hele_messages', row: { id: core.id('hl'), profile_id: null, role: 'user', content: anonymise(question), created_at: at, flagged_emergency: decision.flagged } }]);
      }
      return { ok: true, reply };
    },
  };
}
