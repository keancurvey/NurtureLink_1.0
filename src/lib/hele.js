// Hele AI's matching (PAT-A-01 to PAT-A-06), pure and bilingual. It reads a question in English, Filipino or Taglish,
// forgives small spelling slips, and decides in this order:
//   1. a danger sign (PAT-A-04): the normal reply is replaced by an urgent one;
//   2. a request Hele must not answer (PAT-A-03): the meaning of her own readings, medicines and doses, a diagnosis;
//   3. the best entry of the curated knowledge base (PAT-A-02);
//   4. otherwise a polite handoff.
// Hele never diagnoses, prescribes or interprets the patient's own readings. The knowledge base is in sim/heleKb.js; the
// store's hele_chat action (store/hele.js) puts the two together. The danger-sign and refusal rules are proposals for a
// clinician to review (risk R-11).

/** Lower case, no accents, no punctuation, single spaces: "Dumudugo po ako!!" becomes "dumudugo po ako". */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export const tokenize = (text) => {
  const clean = normalize(text);
  return clean ? clean.split(' ') : [];
};

/** The edit distance between two words, giving up early once it passes the limit. */
export function editDistance(a, b, limit = 2) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const value = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row.push(value);
      if (value < best) best = value;
    }
    if (best > limit) return limit + 1;
    previous = row;
  }
  return previous[b.length];
}

/**
 * How well one word of a question matches a keyword: 2 for the same word or a word that holds it (Filipino adds letters in
 * the middle, so "gumagalaw" holds "galaw"), 1 for a near spelling of a longer word, otherwise 0. Short words must be equal.
 */
export function wordScore(token, word, strict = false) {
  if (token === word) return 2;
  if (word.length >= 4 && token.length >= word.length && token.includes(word)) return 2;
  if (word.length >= (strict ? 6 : 5) && token.length >= 4) {
    const limit = !strict && word.length >= 9 ? 2 : 1;
    if (editDistance(token, word, limit) <= limit) return 1;
  }
  return 0;
}

/** A term is one word or a phrase of words; a phrase matches when its words follow each other in the question. */
function termScore(tokens, normalized, term, strict = false) {
  const words = term.split(' ');
  if (words.length === 1) {
    let best = 0;
    for (const token of tokens) best = Math.max(best, wordScore(token, term, strict));
    return best;
  }
  if ((` ${normalized} `).includes(` ${term} `)) return 3;
  // A phrase with a small spelling slip in each word still counts, if the words stay in order and next to each other.
  for (let i = 0; i + words.length <= tokens.length; i += 1) {
    if (words.every((word, k) => wordScore(tokens[i + k], word, strict) > 0)) return 2;
  }
  return 0;
}

// Danger signs and refusals use the strict spelling rule: a slip of one letter in a long word, never two ("gumagana" is not "gumagalaw").
const hits = (tokens, normalized, terms) => terms.some((term) => termScore(tokens, normalized, term, true) > 0);

// ---------- Language ----------

const FIL_WORDS = ['ang', 'ng', 'sa', 'ko', 'ba', 'po', 'opo', 'ako', 'mo', 'ka', 'na', 'ay', 'hindi', 'wala', 'walang', 'may', 'naman', 'kasi', 'pwede', 'puwede', 'paano', 'bakit', 'ano', 'anong', 'masakit', 'sakit', 'buntis', 'tiyan', 'galaw', 'huminga', 'dumudugo', 'dugo', 'ulo', 'paningin', 'malabo', 'sobra', 'sobrang', 'matinding', 'kumain', 'inumin', 'matulog', 'ilang', 'kailan', 'saan', 'pano', 'yung', 'mga', 'namin', 'natin', 'lang', 'din', 'rin', 'nang', 'si', 'ni', 'kay', 'at', 'ito', 'iyon', 'siya', 'gusto', 'kailangan', 'dapat', 'nahihirapan', 'hirap', 'maaari', 'salamat', 'kumusta', 'magandang', 'umaga', 'hapon', 'gabi', 'tulong', 'sanggol'];
const EN_WORDS = ['the', 'is', 'are', 'my', 'i', 'am', 'can', 'what', 'how', 'should', 'do', 'does', 'of', 'to', 'and', 'for', 'when', 'why', 'where', 'it', 'this', 'that', 'with', 'have', 'has', 'not', 'no', 'there', 'about', 'please', 'help', 'thanks', 'thank', 'hello', 'hi', 'pain', 'severe', 'bleeding', 'headache', 'vision', 'blurred', 'eat', 'sleep', 'safe', 'normal', 'turned', 'off', 'app', 'phone'];

/** 'fil' or 'en' for a question: the language with more of its common words. Taglish with no clear lead gets the fallback. */
export function detectLanguage(text, fallback = 'en') {
  const tokens = tokenize(text);
  let fil = 0;
  let en = 0;
  for (const token of tokens) {
    if (FIL_WORDS.includes(token)) fil += 1;
    if (EN_WORDS.includes(token)) en += 1;
  }
  if (fil > en) return 'fil';
  if (en > fil) return 'en';
  return fallback === 'fil' ? 'fil' : 'en';
}

// ---------- Danger signs (PAT-A-04) ----------
// A sign matches when any one of its rules matches; a rule matches when every one of its groups has a hit in the question.

const HEAVY = ['heavy', 'heavily', 'severe', 'lot', 'lots', 'much', 'soaking', 'gushing', 'profuse', 'nonstop', 'wont stop', 'malakas', 'marami', 'madami', 'sobra', 'sobrang', 'grabe', 'ang dami', 'hindi tumitigil', 'di tumitigil', 'hindi tumigil', 'di tumigil', 'tuloy tuloy', 'tuluy tuluy', 'sunod sunod', 'continuous', 'continuously', 'non stop', 'tumutulo', 'matindi', 'matinding', 'umaagos', 'pad', 'pads', 'napkin', 'napkins', 'soaked'];
const BLEED = ['bleeding', 'bleed', 'bleeds', 'bloody', 'lot of blood', 'lots of blood', 'much blood', 'blood everywhere', 'dumudugo', 'pagdurugo', 'dugo', 'nagdurugo', 'duguan', 'spotting'];
const VAGINAL = ['vagina', 'vaginal', 'down there', 'puki', 'pwerta', 'ari ng babae'];
const MINOR_BLEED = ['gum', 'gums', 'gilagid', 'nose', 'nosebleed', 'ilong', 'finger', 'daliri', 'cut', 'sugat', 'wound', 'tooth', 'ngipin', 'pressure', 'presyon', 'sugar', 'asukal', 'test', 'donate'];
const SEVERE = ['severe', 'terrible', 'worst', 'unbearable', 'intense', 'excruciating', 'very bad', 'sobrang', 'sobra', 'matinding', 'matindi', 'grabe', 'malala', 'hindi kaya', 'di kaya', 'hindi matiis', 'di matiis', 'napakasakit'];
const HEADACHE = ['headache', 'head ache', 'sakit ng ulo', 'sakit ulo', 'masakit ang ulo', 'masakit ulo', 'migraine'];
const NEG = ['no', 'not', 'dont', 'doesnt', 'didnt', 'isnt', 'hasnt', 'havent', 'cant', 'cannot', 'stopped', 'stop', 'barely', 'hardly', 'hindi', 'di', 'wala', 'walang', 'tumigil', 'huminto', 'nawala', 'nawalan', 'ayaw', 'hinde'];
const MOVE = ['move', 'moving', 'movement', 'movements', 'kick', 'kicking', 'kicks', 'galaw', 'gumagalaw', 'gumalaw', 'sipa', 'sumisipa', 'sumipa', 'malikot', 'umiikot', 'tumitibok'];

/**
 * The six signs of PLAN.md Section 5.10 with the words that tell them, in English, Filipino and Taglish. Each has an id that
 * names its text in sim/heleKb.js. Written to err on the side of showing help: an urgent reply for something that was not
 * urgent costs a moment, a normal reply for something that was costs far more.
 */
export const DANGER_SIGNS = [
  // Any bleeding while pregnant is worth a call, so bleeding alone counts unless it is plainly about a gum, a nose, a cut or blood pressure.
  { id: 'heavy_bleeding', rules: [[BLEED, HEAVY], [BLEED, VAGINAL], { groups: [BLEED], not: MINOR_BLEED }] },
  {
    id: 'severe_headache_blurred_vision',
    rules: [
      [HEADACHE, ['blurred', 'blurry', 'blur', 'malabo', 'nanlalabo', 'lumalabo', 'dim vision', 'spots', 'double vision', 'paningin', 'vision', 'nakikita']],
      [HEADACHE, SEVERE],
    ],
  },
  { id: 'no_baby_movement', rules: [[NEG, MOVE], [NEG, ['feel', 'feeling', 'maramdaman', 'nararamdaman', 'ramdam', 'nadarama'], ['baby', 'sanggol', 'bata', 'anak', 'tiyan']]] },
  { id: 'convulsions', rules: [[['convulsion', 'convulsions', 'convulsing', 'seizure', 'seizures', 'kombulsyon', 'kumbulsyon', 'kombulsiyon', 'kumbulsiyon', 'nagkukumbulsyon', 'nagkokombulsyon', 'ngumingisay']]] },
  { id: 'severe_abdominal_pain', rules: [[['pain', 'painful', 'hurts', 'hurt', 'cramp', 'cramps', 'cramping', 'sakit', 'masakit', 'kirot', 'kumikirot', 'hilab', 'humihilab'], ['abdomen', 'abdominal', 'stomach', 'tummy', 'belly', 'tiyan', 'puson', 'sikmura', 'balakang'], SEVERE]] },
  {
    id: 'trouble_breathing',
    rules: [
      [['hirap', 'hirap na', 'nahihirapan', 'trouble', 'difficulty', 'difficult', 'hard', 'cant', 'cannot', 'short', 'shortness', 'struggling', 'hindi', 'di', 'hinde', 'naghahabol', 'gasping'], ['breathe', 'breathing', 'breath', 'huminga', 'paghinga', 'hininga', 'makahinga', 'hingal', 'hinihingal']],
      [['hinihingal', 'naghahabol ng hininga', 'shortness of breath']],
    ],
  },
];

/** The danger sign a question describes, or null. */
export function detectDanger(text, signs = DANGER_SIGNS) {
  const normalized = normalize(text);
  const tokens = normalized ? normalized.split(' ') : [];
  if (tokens.length === 0) return null;
  for (const sign of signs) {
    const matches = (rule) => {
      const { groups, not = [] } = Array.isArray(rule) ? { groups: rule } : rule;
      return groups.every((terms) => hits(tokens, normalized, terms)) && !hits(tokens, normalized, not);
    };
    if (sign.rules.some(matches)) return sign.id;
  }
  return null;
}

// ---------- What Hele does not answer (PAT-A-03) ----------

const POSSESSIVE = ['my', 'mine', 'ko', 'namin', 'akin', 'aking', 'ako'];
const READING = ['reading', 'readings', 'result', 'results', 'resulta', 'heart rate', 'heartrate', 'fhr', 'bpm', 'spo2', 'oxygen', 'temperature', 'temp', 'pulse', 'heartbeat', 'tibok', 'puso', 'lagnat', 'init ng katawan'];
const JUDGEMENT = ['normal', 'okay', 'ok', 'fine', 'good', 'bad', 'safe', 'dangerous', 'healthy', 'high', 'low', 'mean', 'means', 'wrong', 'abnormal', 'problem', 'worried', 'worry', 'concerning', 'ibig sabihin', 'mataas', 'mababa', 'maayos', 'ayos', 'delikado', 'ligtas', 'nakakabahala', 'okey', 'tama', 'mali', 'masama', 'mabuti'];
const APP_TOPIC = ['unverified', 'sync', 'synced', 'pair', 'pairing', 'connect', 'connected', 'battery', 'charge', 'charging', 'check now', 'disabled', 'turned off', 'greyed', 'language', 'offline', 'status', 'statuses', 'needs attention', 'label', 'colour', 'color'];
const MEDICINE = ['medicine', 'medicines', 'medication', 'medications', 'drug', 'drugs', 'pill', 'pills', 'tablet', 'tablets', 'dose', 'dosage', 'paracetamol', 'ibuprofen', 'antibiotic', 'antibiotics', 'painkiller', 'painkillers', 'gamot', 'pampaginhawa', 'inumin na gamot', 'iron', 'ferrous', 'calcium', 'herbal', 'tawas', 'hilot'];
const MEDICINE_ASK = ['can', 'may', 'should', 'pwede', 'puwede', 'okay', 'ok', 'safe', 'ligtas', 'ilan', 'ilang', 'how many', 'how much', 'magkano', 'gaano', 'take', 'inumin', 'uminom', 'dose', 'dosage', 'recommend', 'ano', 'what'];
const DIAGNOSIS = ['am i sick', 'is it preeclampsia', 'preeclampsia ba', 'diabetes ba', 'what disease', 'what illness', 'what condition do i have', 'diagnose me', 'diagnose', 'diagnosis', 'meron ba akong sakit', 'may sakit ba ako', 'ano ang sakit ko', 'ano sakit ko', 'ano ang diperensya ko'];
const CONDITIONS = ['preeclampsia', 'pre eclampsia', 'gestational diabetes', 'diabetes', 'anemia', 'miscarriage', 'ectopic', 'infection', 'uti', 'hypertension', 'high blood'];
const HAVE_I = ['do i have', 'am i', 'have i got', 'meron ba ako', 'may ba ako', 'ba ako', 'ba akong', 'ako ba', 'meron ba akong', 'may ba akong'];
const GENERAL_VITAMIN = ['what are', 'ano ang', 'ano yung', 'why', 'bakit', 'benefit', 'importance', 'important', 'tungkol'];

/** 'own_readings', 'medicine', 'diagnosis' or null: what the question asks that Hele will not answer. */
export function detectRefusal(text) {
  const normalized = normalize(text);
  const tokens = normalized ? normalized.split(' ') : [];
  if (tokens.length === 0) return null;
  const reading = hits(tokens, normalized, READING);
  const judgement = hits(tokens, normalized, JUDGEMENT);
  const own = hits(tokens, normalized, POSSESSIVE) || /\d/.test(normalized);
  // A question about what a status or a label of the app means is app help, not the meaning of a reading.
  if (reading && judgement && own && !hits(tokens, normalized, APP_TOPIC)) return 'own_readings';
  if (hits(tokens, normalized, DIAGNOSIS) || (hits(tokens, normalized, CONDITIONS) && hits(tokens, normalized, HAVE_I))) return 'diagnosis';
  if (hits(tokens, normalized, MEDICINE) && hits(tokens, normalized, MEDICINE_ASK) && !hits(tokens, normalized, GENERAL_VITAMIN)) return 'medicine';
  return null;
}

// ---------- The knowledge base ----------

/**
 * The best entry for a question, or null. entries: [{ id, terms }] where terms are words and phrases in both languages.
 * A phrase counts for more than a word, a word ending in * (a distinctive word) counts for most, and a near spelling counts
 * for less. minScore is the least that answers (an entry may set its own).
 */
export function matchEntry(text, entries, { minScore = 3 } = {}) {
  const normalized = normalize(text);
  const tokens = normalized ? normalized.split(' ') : [];
  if (tokens.length === 0) return null;
  let best = null;
  for (const entry of entries) {
    let score = 0;
    for (const term of entry.terms) {
      // A term ending in * is distinctive: one such word answers on its own. Otherwise a word counts for little and a phrase for more.
      const strong = term.endsWith('*');
      const text = strong ? term.slice(0, -1) : term;
      score += termScore(tokens, normalized, text) * (strong ? 3 : text.includes(' ') ? 1.5 : 1);
    }
    if (score >= (entry.minScore ?? minScore) && (!best || score > best.score)) best = { entry, score };
  }
  return best ? best.entry : null;
}

/** The question as it may be kept when she has agreed to question logging (PAT-A-06): no numbers of six digits or more, no emails, no links. */
export function anonymise(text) {
  return String(text ?? '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/\+?\d[\d\s-]{5,}\d/g, '[number]')
    .trim();
}

/**
 * Answer one question: { kind, entry?, sign?, refusal?, lang, flagged }.
 * kind is 'danger', 'refusal', 'answer', 'smalltalk' or 'unknown'. lang is the language of the answer: the language the
 * question is written in, or the app language when it cannot be told. flagged is true for a danger sign (hele_messages.flagged_emergency).
 */
export function decide(text, { entries, lang = 'en', minScore = 3 } = {}) {
  const language = detectLanguage(text, lang);
  const sign = detectDanger(text);
  if (sign) return { kind: 'danger', sign, lang: language, flagged: true };
  const refusal = detectRefusal(text);
  if (refusal) return { kind: 'refusal', refusal, lang: language, flagged: false };
  const entry = matchEntry(text, entries, { minScore });
  if (entry) return { kind: entry.area === 'smalltalk' ? 'smalltalk' : 'answer', entry, lang: language, flagged: false };
  return { kind: 'unknown', lang: language, flagged: false };
}
