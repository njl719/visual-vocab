/** Irregular forms that a stem match would miss ("teach" → "taught", "goose" → "geese"). */
const IRREGULAR = new Map(
  "arise arose arisen|awake awoke awoken|bear bore borne born|beat beat beaten|become became|begin began begun beginn|bend bent|bet bet|bind bound|bite bit bitten|bleed bled|blow blew blown|break broke broken|breed bred|bring brought|broadcast broadcast|build built|burn burnt burned|burst burst|buy bought|catch caught|choose chose chosen|cling clung|come came|cost cost|creep crept|cut cut cutt|deal dealt|dig dug|do did done does|draw drew drawn|dream dreamt dreamed|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feed fed|feel felt|fight fought|find found|flee fled|fling flung|fly flew flown flies|forbid forbade forbidden|foresee foresaw foreseen|forget forgot forgotten|forgive forgave forgiven|freeze froze frozen|get got gotten gett|give gave given|go went gone goes|goose geese|grind ground|grow grew grown|hang hung|have had has|hear heard|hide hid hidden|hit hit hitt|hold held|hurt hurt|keep kept|kneel knelt|know knew known|lay laid|lead led|lean leant leaned|leap leapt leaped|learn learnt learned|leave left|lend lent|let let|lie lay lain|light lit|lose lost|make made|mean meant|meet met|mistake mistook mistaken|outgrow outgrew outgrown|overcome overcame|overtake overtook overtaken|overthrow overthrew overthrown|ox oxen|pay paid|prove proved proven|put put putt|quit quit|read read|rewind rewound|ride rode ridden|ring rang rung|rise rose risen|run ran runn|say said|see saw seen|seek sought|sell sold|send sent|set set|sew sewed sewn|shake shook shaken|shed shed|shine shone|shoot shot|show showed shown|shrink shrank shrunk|shut shut|sing sang sung|sink sank sunk|sit sat sitt|sleep slept|slide slid|sling slung|speak spoke spoken|speed sped|spend spent|spill spilt spilled|spin spun spinn|spy spied spies|mislead misled|spit spat spitt|split split|spread spread|spring sprang sprung|stand stood|steal stole stolen|stick stuck|sting stung|stink stank stunk|stride strode|strike struck|string strung|strive strove striven|swear swore sworn|sweep swept|swell swelled swollen|swim swam swum swimm|swing swung|take took taken|teach taught|tear tore torn|tell told|think thought|throw threw thrown|tread trod trodden|undergo underwent undergone|underlie underlay underlain|understand understood|undertake undertook undertaken|uphold upheld|upset upset|wake woke woken|wear wore worn|weave wove woven|weep wept|win won winn|wind wound|withdraw withdrew withdrawn|withhold withheld|write wrote written|be was were been is are am|child children|man men|woman women|foot feet|tooth teeth|mouse mice|person people|good better best|bad worse worst|far further farther furthest"
    .split("|")
    .map((row) => row.split(" "))
    .map(([base, ...forms]) => [base, forms] as const),
);

/** Bidirectional UK/US & orthographic variant stems so cloze/highlight match authentic British & American sentences. */
const SPELLING_VARIANT_GROUPS: readonly (readonly string[])[] = [
  ["skeptical", "sceptical"],
  ["speciality", "specialty"],
  ["cozy", "cosy"],
  ["mould", "mold"],
  ["sulfur", "sulphur"],
  ["fulfill", "fulfil"],
  ["enroll", "enrol"],
  ["distill", "distil"],
  ["e-mail", "email"],
  ["program", "programme"],
  ["dialog", "dialogue"],
  ["catalog", "catalogue"],
  ["analog", "analogue"],
  ["judgment", "judgement"],
  ["acknowledgment", "acknowledgement"],
  ["artifact", "artefact"],
  ["gray", "grey"],
  ["tire", "tyre"],
  ["plow", "plough"],
  ["aging", "ageing"],
  ["check", "cheque"],
  ["odor", "odour"],
];

const SPELLING_VARIANTS = new Map<string, string[]>();
for (const group of SPELLING_VARIANT_GROUPS) {
  for (const form of group) {
    SPELLING_VARIANTS.set(form, [...group]);
  }
}

function orthographicAlternates(w: string): string[] {
  const forms = new Set<string>([w]);
  const listed = SPELLING_VARIANTS.get(w);
  if (listed) for (const f of listed) forms.add(f);
  // UK/US productive alternations: -or/-our, -er/-re, -ise/-ize, -yse/-yze
  if (w.length >= 5) {
    if (w.endsWith("our")) forms.add(w.slice(0, -3) + "or");
    else if (w.endsWith("or") && !w.endsWith("oor")) forms.add(w.slice(0, -2) + "our");
    if (w.endsWith("re") && /[^aeiou]re$/.test(w)) forms.add(w.slice(0, -2) + "er");
    else if (w.endsWith("er") && /(?:cent|fib|met|lit|theat|calib|somb|spect|lust|meag|sab)er$/.test(w)) {
      forms.add(w.slice(0, -2) + "re");
    }
    if (w.endsWith("ise")) forms.add(w.slice(0, -3) + "ize");
    else if (w.endsWith("ize")) forms.add(w.slice(0, -3) + "ise");
    if (w.endsWith("yse")) forms.add(w.slice(0, -3) + "yze");
    else if (w.endsWith("yze")) forms.add(w.slice(0, -3) + "yse");
  }
  return [...forms];
}

function singleTermPattern(raw: string): string {
  const w = raw.trim().toLowerCase();
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (/\s/.test(w)) return w.split(/\s+/).map(esc).join("\\s+");
  const irregular = IRREGULAR.get(w);
  if (irregular) return `(?:${[w, ...irregular].map(esc).join("|")})${w.length <= 2 ? "" : "[a-z]{0,3}"}`;
  if (w.length <= 2) return esc(w);

  const parts: string[] = [];
  for (const form of orthographicAlternates(w)) {
    let stem = form;
    if (form.length > 3 && /[^aeiou]y$|e$/.test(form)) stem = form.slice(0, -1);
    const double = /[^aeiou][aeiou][bdgmnprt]$/.test(form) ? `${esc(form.slice(-1))}?` : "";
    parts.push(`${esc(stem)}${double}[a-z]{0,4}`);
    // Noun -f / -fe pluralization (shelf → shelves, knife → knives)
    if (form.length > 3 && /fe?$/.test(form)) {
      const fStem = form.replace(/fe?$/, "");
      parts.push(`${esc(fStem)}ves`);
    }
  }
  return parts.length === 1 ? parts[0] : `(?:${parts.join("|")})`;
}

/** Find the headword (or an inflected / UK-US variant form) inside an example sentence. */
export function headwordPattern(word: string) {
  const w = word.trim().toLowerCase();
  const alts = w
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  const body = alts.length > 1 ? `(?:${alts.map(singleTermPattern).join("|")})` : singleTermPattern(w);
  return new RegExp(`(?<![A-Za-z])(${body})(?![A-Za-z])`, "i");
}

export function splitHighlight(sentence: string, word: string): [string, string, string] | null {
  const m = headwordPattern(word).exec(sentence);
  if (!m) return null;
  return [sentence.slice(0, m.index), m[0], sentence.slice(m.index + m[0].length)];
}

export function gap(sentence: string, word: string) {
  const parts = splitHighlight(sentence, word);
  return parts ? { before: parts[0], hidden: parts[1], after: parts[2] } : null;
}

export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[’‘]/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export function shuffle<T>(xs: T[], seed = Math.random() * 2 ** 31): T[] {
  const out = [...xs];
  let x = Math.floor(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Collocations are stored as "english｜中文". */
export const splitPair = (s: string) => {
  const [en, zh] = s.split(/[｜|]/);
  return { en: (en || "").trim(), zh: (zh || "").trim() };
};

export const plural = (n: number) => n.toLocaleString("en-US");
