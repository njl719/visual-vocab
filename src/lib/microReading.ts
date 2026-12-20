import type { Entry } from "../atlas/types";
import { getKaoyanIntel, isPolysemyWord } from "./kaoyanExam";
import { hashSeed, headwordPattern, normalize, shuffle, splitHighlight } from "./text";

export interface MicroReadingWord {
  id: string;
  word: string;
  pos: string;
  zh: string;
  isPolysemy: boolean;
  isPriority: boolean;
  examHint?: string;
}

export interface MicroReadingParagraph {
  en: string;
  zh: string;
  wordIds: string[];
}

export interface MicroReadingQuestion {
  id: string;
  wordId: string;
  word: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface MicroReadingPassage {
  id: string;
  title: string;
  titleZh: string;
  theme: string;
  wordCount: number;
  paragraphs: MicroReadingParagraph[];
  coveredWords: MicroReadingWord[];
  totalCandidates: number;
  questions: MicroReadingQuestion[];
}

export interface PassageSegment {
  text: string;
  wordId?: string;
}

export interface MicroReadingOptions {
  /** Deterministic variation seed (increment to rotate perspective & remaining words). */
  seed?: number;
  /** High-priority word IDs (e.g. wrong answers or new words in this session). */
  priorityIds?: readonly string[];
  /** Target total English word count (default ~150). */
  targetWords?: number;
  /** Extra pool of entries for distractor meanings when the session itself is small. */
  distractorPool?: readonly Pick<Entry, "id" | "w" | "senses">[];
}

interface DiscourseFrame {
  theme: string;
  title: string;
  titleZh: string;
  openEn: string;
  openZh: string;
  bridges: readonly { en: string; zh: string }[];
  closeEn: string;
  closeZh: string;
}

const FRAMES: readonly DiscourseFrame[] = [
  {
    theme: "社会与制度观察",
    title: "Navigating Institutions, Evidence, and Public Decisions",
    titleZh: "制度、证据与公共决策的再思考",
    openEn: "Across contemporary public life, scholars repeatedly examine how rules, evidence, and human judgment interact under pressure.",
    openZh: "在当代公共生活中，学者们反复审视规则、证据与人类判断在压力之下如何相互作用。",
    bridges: [
      { en: "In practice,", zh: "在实践中，" },
      { en: "At the same time,", zh: "与此同时，" },
      { en: "More broadly,", zh: "从更广的视角来看，" },
      { en: "However, closer scrutiny reveals another dimension:", zh: "然而，更细致的审视揭示了另一层维度：" },
      { en: "Equally important,", zh: "同样重要的是，" },
    ],
    closeEn: "Ultimately, sound judgment depends on reading both data and context with disciplined care.",
    closeZh: "归根结底，稳健的判断取决于以严谨审慎的态度同时读懂数据与语境。",
  },
  {
    theme: "科技与认知变迁",
    title: "Technology, Attention, and the Shifting Terms of Knowledge",
    titleZh: "技术、注意力与知识边界的迁徙",
    openEn: "Rapid technological shifts rarely arrive as neutral tools; they quietly reshape habits, standards, and shared expectations.",
    openZh: "迅猛的技术变革很少只是中立工具，它总在潜移默化中重塑习惯、标准与共同预期。",
    bridges: [
      { en: "For observers,", zh: "在观察者看来，" },
      { en: "Yet empirical evidence points to a sharper tension:", zh: "但实证数据指向了更尖锐的张力：" },
      { en: "Furthermore,", zh: "此外，" },
      { en: "In a similar vein,", zh: "循着相似的脉络，" },
      { en: "Beneath the surface,", zh: "在表象之下，" },
    ],
    closeEn: "Understanding these quiet trade-offs is essential for anyone trying to interpret modern change.",
    closeZh: "理解这些不易察觉的权衡取舍，是读懂现代变革的关键所在。",
  },
  {
    theme: "经济与组织治理",
    title: "Incentives, Constraints, and Long-Term Resilience",
    titleZh: "激励机制、约束条件与长期韧性",
    openEn: "Economic and organizational choices often look straightforward on paper, yet real-world constraints quickly complicate every plan.",
    openZh: "经济与组织决策在纸面上往往显得直截了当，但现实约束很快会让每项计划变得错综复杂。",
    bridges: [
      { en: "Specifically,", zh: "具体而言，" },
      { en: "By contrast,", zh: "相比之下，" },
      { en: "Over time,", zh: "假以时日，" },
      { en: "Even so,", zh: "即便如此，" },
      { en: "Looking ahead,", zh: "展望未来，" },
    ],
    closeEn: "Balancing immediate efficiency with durable trust remains a defining test for modern leaders.",
    closeZh: "在眼前效率与长久信任之间取得平衡，仍是当代决策者面临的核心考验。",
  },
];

export function countEnglishWords(text: string): number {
  const tokens = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return tokens ? tokens.length : 0;
}

/** Common function-word openers that are always safe to lowercase after a comma bridge, even before a proper noun. */
const ALWAYS_LOWER_OPENERS = new Set([
  // Articles & determiners
  "the", "a", "an", "this", "that", "these", "those", "my", "your", "his", "her", "its", "our", "their",
  "each", "every", "either", "neither", "another", "other", "such", "what", "which", "whose",
  // Pronouns (excluding "I")
  "we", "you", "he", "she", "it", "they", "one", "someone", "somebody", "anyone", "anybody",
  "everyone", "everybody", "no", "nobody", "nothing", "something", "anything", "everything", "there", "here",
  // Quantifiers
  "many", "much", "most", "more", "few", "fewer", "little", "less", "several", "some", "any", "all",
  "both", "half", "enough", "numerous", "countless", "various", "certain", "multiple",
  // Prepositions & conjunctions
  "in", "on", "at", "by", "for", "from", "with", "without", "within", "under", "over", "through",
  "throughout", "across", "among", "between", "beyond", "behind", "beside", "before", "after", "during",
  "since", "until", "despite", "against", "around", "about", "into", "onto", "toward", "towards", "upon",
  "regarding", "concerning", "given", "following", "including", "excluding", "unlike",
  "although", "though", "while", "whereas", "because", "when", "whenever", "where", "wherever", "whether",
  "if", "unless", "once", "as", "even", "rather", "instead", "and", "but", "or", "nor", "so", "yet",
  // Discourse adverbs
  "however", "nevertheless", "nonetheless", "furthermore", "moreover", "meanwhile", "therefore", "thus",
  "hence", "consequently", "accordingly", "otherwise", "still", "indeed", "notably", "similarly",
  "likewise", "conversely", "finally", "ultimately", "initially", "originally", "historically",
  "traditionally", "recently", "currently", "today", "nowadays", "tomorrow", "yesterday", "sometimes",
  "often", "usually", "always", "never", "rarely", "seldom", "frequently", "gradually", "rapidly",
  "increasingly", "largely", "mostly", "nearly", "almost", "merely", "simply", "only", "just",
  "perhaps", "maybe", "probably", "possibly", "clearly", "obviously", "surprisingly", "ironically",
  "paradoxically", "unfortunately", "fortunately", "importantly", "crucially", "fundamentally",
  "essentially", "generally", "typically", "broadly", "strictly", "politically", "economically",
  "socially", "scientifically", "technologically", "empirically", "locally", "globally",
]);

/** Common academic nouns, adjectives, numerals, and gerunds that lowercase cleanly when not part of a Title Case proper phrase. */
const COMMON_CONTENT_OPENERS = new Set([
  // Numerals & collectives
  "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "dozen", "dozens", "hundred", "hundreds", "thousand", "thousands", "million", "millions",
  // Gerunds & participles
  "being", "having", "doing", "making", "taking", "giving", "getting", "finding", "keeping",
  "building", "creating", "using", "working", "living", "learning", "reading", "writing", "thinking",
  "trying", "facing", "addressing", "understanding", "balancing", "managing", "protecting", "reducing",
  "improving", "expanding", "developing", "measuring", "evaluating", "comparing", "examining", "studying",
  "analyzing", "observing", "judging", "deciding", "choosing", "planning", "shifting", "changing",
  "moving", "growing", "rising", "falling", "remaining", "becoming", "relying", "rethinking",
  // Common nouns & academic plurals
  "people", "students", "researchers", "scientists", "scholars", "analysts", "experts", "critics",
  "observers", "leaders", "policymakers", "officials", "regulators", "authorities", "governments",
  "institutions", "organizations", "companies", "firms", "corporations", "businesses", "industries",
  "markets", "economies", "societies", "communities", "citizens", "voters", "consumers", "workers",
  "employees", "employers", "managers", "investors", "doctors", "patients", "teachers", "schools",
  "universities", "colleges", "courts", "judges", "lawyers", "writers", "authors", "editors",
  "journalists", "readers", "listeners", "viewers", "users", "children", "parents", "families",
  "adults", "humans", "individuals", "groups", "teams", "committees", "boards", "panels", "councils",
  "agencies", "departments", "nations", "countries", "states", "cities", "towns", "regions", "areas",
  "systems", "networks", "platforms", "technologies", "algorithms", "machines", "computers", "devices",
  "tools", "automation", "data", "evidence", "research", "studies", "surveys", "reports", "findings",
  "results", "trends", "patterns", "factors", "forces", "pressures", "constraints", "incentives",
  "policies", "policy", "laws", "rules", "regulations", "standards", "norms", "values", "beliefs",
  "attitudes", "habits", "choices", "decisions", "actions", "efforts", "attempts", "reforms",
  "changes", "shifts", "debates", "arguments", "disputes", "conflicts", "tensions", "risks", "threats",
  "challenges", "problems", "issues", "crises", "costs", "benefits", "gains", "losses", "profits",
  "wages", "incomes", "prices", "budgets", "resources", "energy", "climate", "weather", "nature",
  "water", "food", "health", "medicine", "education", "knowledge", "information", "news", "media",
  "language", "culture", "history", "art", "music", "science", "progress", "growth", "innovation",
  "competition", "cooperation", "trust", "power", "freedom", "justice", "equality", "democracy",
  "privacy", "security", "safety", "quality", "efficiency", "stability", "resilience",
  // Common adjectives
  "public", "private", "modern", "traditional", "recent", "new", "old", "young", "large", "small",
  "major", "minor", "global", "local", "national", "urban", "rural", "social", "economic", "political",
  "cultural", "moral", "ethical", "legal", "financial", "digital", "technical", "technological",
  "scientific", "academic", "empirical", "behavioral", "human", "natural", "environmental", "industrial", "commercial",
  "corporate", "institutional", "structural", "long-term", "short-term", "rapid", "slow", "sharp",
  "subtle", "strong", "weak", "high", "low", "wide", "narrow", "deep", "broad", "clear", "simple",
  "complex", "common", "rare", "key", "core", "main", "primary", "basic", "central", "effective",
  "successful", "good", "bad", "great", "better", "best", "worse", "worst", "true", "false", "real",
  "genuine", "honest", "careful", "sound", "fair", "open", "free", "full", "early", "late",
]);

/**
 * Lowercase the leading capital letter after a comma discourse bridge ONLY when the opening word
 * is a recognized common non-proper sentence opener. Proper names, acronyms, and titles
 * (`Sarah`, `Tom`, `Harvard`, `Dr.`, `Mr.`, `Prof.`, etc.) stay capitalized.
 */
export function lowerLeadingCapital(sentence: string): string {
  const trimmed = sentence.trim();
  if (!trimmed) return "";
  if (/^(?:I\b|[A-Z]{2,}\b|[A-Z][a-z]+\.)/.test(trimmed)) return trimmed;
  const m = trimmed.match(/^([A-Z][a-z]+(?:-[a-z]+)?)\b/);
  if (!m) return trimmed;
  const firstWord = m[1];
  const lower = firstWord.toLowerCase();
  if (ALWAYS_LOWER_OPENERS.has(lower)) {
    return trimmed[0].toLowerCase() + trimmed.slice(1);
  }
  const isAbstractCommon = /^[a-z]{3,}(?:ment|ments|tion|tions|sion|sions|ity|ities|ism|ance|ence|ship|ness|ists)$/.test(lower);
  if (COMMON_CONTENT_OPENERS.has(lower) || isAbstractCommon) {
    // Preserve Title Case proper noun phrases such as "New York", "Urban Institute", "Public Health England".
    const afterWord = trimmed.slice(firstWord.length);
    if (/^\s+[A-Z]/.test(afterWord)) return trimmed;
    return trimmed[0].toLowerCase() + trimmed.slice(1);
  }
  return trimmed;
}

const POS_TOKEN_PATTERN =
  "(?:phr\\.\\s*v|interj|modal|prep|conj|pron|abbr|adj|adv|det|art|num|aux|vt|vi|pl|n|v|a|ad)\\.";
const LEADING_COMPOUND_POS_RE = new RegExp(`^((?:${POS_TOKEN_PATTERN}(?:\\s*[,/｜|]\\s*)?)+)\\s*(.*)$`, "i");
const SECONDARY_POS_SPLIT_RE = new RegExp(`(?:\\s+|[/｜|；;]\\s*)(?=\\b${POS_TOKEN_PATTERN}(?:\\s|$|\\())`, "i");

/** Trim verbose multi-sense catalog glosses so micro-reading quiz options stay visually balanced. */
export function conciseGloss(raw: string, maxLen = 20): string {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "";

  let posPrefix = "";
  let body = text;
  const posMatch = text.match(LEADING_COMPOUND_POS_RE);
  if (posMatch && posMatch[2].trim()) {
    posPrefix = posMatch[1].replace(/[\s,/｜|]+$/, "").replace(/\s*\/\s*/g, "/").trim();
    body = posMatch[2].trim();
  }

  // Drop trailing secondary POS clauses (e.g. "计划；项目 v. 投射；放映" or "描述，报道；理由 / v. (for) 解释")
  // without breaking compound leading POS tags ("v./n.", "interj., n.") or word-internal letters ("adv.", "pron.").
  const splitParts = body.split(SECONDARY_POS_SPLIT_RE);
  let firstBody = (splitParts[0]?.trim() ? splitParts[0] : body)
    .replace(/[\s/｜|·，,；;、]+$/, "")
    .trim();

  // Strip English collocation frames preceding a Chinese gloss (e.g. "rely on/upon somebody：依赖；依靠" -> "依赖；依靠")
  // and leading variant notes ("〔Catholic；也称 Roman Catholic〕天主教徒" -> "天主教徒") so options never leak headwords.
  const frameMatch = firstBody.match(/^[A-Za-z0-9\s/()'’.,|&~–—-]+[：:]\s*([\u4e00-\u9fff（(].+)$/);
  if (frameMatch) firstBody = frameMatch[1].trim();
  const variantStripped = firstBody.replace(/^〔[^〕]+〕\s*/, "").trim();
  if (variantStripped) firstBody = variantStripped;

  const segments = firstBody
    .split(/[；;]/)
    .map((s) => s.replace(/[\s/｜|·，,；;、]+$/, "").trim())
    .filter(Boolean);
  if (!segments.length) return text.slice(0, maxLen).trim();

  const prefixText = posPrefix ? `${posPrefix} ` : "";
  const bodyBudget = Math.max(8, maxLen - prefixText.length);
  let out = segments[0];
  if (segments.length > 1 && out.length + 1 + segments[1].length <= bodyBudget) {
    out = `${out}；${segments[1]}`;
  }
  if (out.length > bodyBudget) {
    const commaParts = out.split(/[，,、]/).map((s) => s.trim()).filter(Boolean);
    if (commaParts.length > 1 && commaParts[0].length <= bodyBudget) {
      let acc = commaParts[0];
      for (let i = 1; i < commaParts.length; i++) {
        if (acc.length + 1 + commaParts[i].length > bodyBudget) break;
        acc += `，${commaParts[i]}`;
      }
      out = acc;
    } else {
      out = `${out.slice(0, Math.max(6, bodyBudget - 1)).trim()}…`;
    }
  }
  return `${prefixText}${out.replace(/[\s/｜|·，,；;、]+$/, "")}`.trim();
}

function ensurePeriod(s: string): string {
  const t = s.trim();
  if (!t) return "";
  return /[.!?。！？]$/.test(t) ? t : `${t}.`;
}

function ensureZhPeriod(s: string): string {
  const t = s.trim();
  if (!t) return "";
  return /[。！？.!?]$/.test(t) ? t : `${t}。`;
}

/** Build a clean, grammatical academic fallback sentence when a custom entry has no example yet. */
function buildFallbackSentence(entry: Entry): { en: string; zh: string } {
  const w = entry.w.trim();
  const pos = (entry.senses[0]?.pos ?? "").toLowerCase();
  const zh = entry.senses[0]?.zh ?? w;
  if (/\bv\b|vt|vi/.test(pos)) {
    return {
      en: `Researchers regularly examine how institutional pressures ${w} everyday decisions across communities.`,
      zh: `研究人员常考察制度压力如何在各社区中影响并体现「${zh}」这一过程。`,
    };
  }
  if (/\badj\b|\ba\./.test(pos)) {
    return {
      en: `Analysts noted that ${w} perspectives can clarify debates that otherwise remain deadlocked.`,
      zh: `分析人士指出，带有「${zh}」特质的视角能够理清原本陷入僵局的争论。`,
    };
  }
  if (/\badv\b|\bad\./.test(pos)) {
    return {
      en: `Policy outcomes shifted ${w} once local stakeholders gained direct oversight of public budgets.`,
      zh: `一旦地方利益相关方直接参与公共预算监督，政策结果便以「${zh}」的方式发生变化。`,
    };
  }
  return {
    en: `Recent policy reviews emphasize the role of ${w} in shaping resilient long-term outcomes.`,
    zh: `近期的政策评估强调了「${zh}」在塑造稳健长期结果中的重要作用。`,
  };
}

function pickSentenceForEntry(entry: Entry, variantSeed: number): { en: string; zh: string; wordCount: number; isExam: boolean } {
  const intel = getKaoyanIntel(entry.w, entry);
  const examCandidates: { en: string; zh: string; isExam: boolean }[] = [];
  const everydayCandidates: { en: string; zh: string; isExam: boolean }[] = [];

  if (intel?.sentences.length) {
    for (const s of intel.sentences) {
      if (splitHighlight(s.en, entry.w)) examCandidates.push({ en: s.en, zh: s.zh, isExam: true });
    }
  }
  // Strictly separate academic/exam examples (index >= 1) from everyday examples (index 0)
  // so cohesive Kaoyan micro-reading passages never pull casual daily-life sentences when an exam sentence exists.
  for (let i = 1; i < entry.ex.length; i++) {
    const ex = entry.ex[i];
    if (ex?.en?.trim() && splitHighlight(ex.en, entry.w)) {
      examCandidates.push({ en: ex.en.trim(), zh: ex.zh.trim(), isExam: true });
    }
  }
  const ex0 = entry.ex[0];
  if (ex0?.en?.trim() && splitHighlight(ex0.en, entry.w)) {
    everydayCandidates.push({ en: ex0.en.trim(), zh: ex0.zh.trim(), isExam: false });
  }

  const pool = examCandidates.length ? examCandidates : everydayCandidates;
  if (!pool.length) {
    const fb = buildFallbackSentence(entry);
    pool.push({ ...fb, isExam: false });
  }
  const picked = pool[Math.abs(variantSeed) % pool.length];
  return {
    en: ensurePeriod(picked.en),
    zh: ensureZhPeriod(picked.zh),
    wordCount: countEnglishWords(picked.en),
    isExam: picked.isExam,
  };
}

const FALLBACK_DISTRACTORS = [
  "n. 临时替代方案；权宜之计",
  "v. 逐步削弱；暗中动摇",
  "adj. 表面化的；流于形式的",
  "n. 长期积累的制度惯例",
  "v. 公开驳回；轻描淡写地否定",
  "adj. 难以预料的；剧烈波动的",
];

function cleanMeaningLabel(entry: Pick<Entry, "senses" | "w">, preferExam?: string): string {
  if (preferExam) return preferExam.trim();
  const first = entry.senses[0];
  if (!first) return entry.w;
  const combined = `${first.pos ? `${first.pos} ` : ""}${first.zh}`.trim();
  return conciseGloss(combined, 22);
}

function buildQuestions(
  selectedEntries: Entry[],
  coveredWords: MicroReadingWord[],
  distractorPool: readonly Pick<Entry, "id" | "w" | "senses">[],
  seed: number,
): MicroReadingQuestion[] {
  if (!selectedEntries.length) return [];
  const wordById = new Map(coveredWords.map((w) => [w.id, w]));
  // Prefer polysemy words and priority/wrong words for the 2 mini reading checks.
  const ranked = [...selectedEntries].sort((a, b) => {
    const wa = wordById.get(a.id);
    const wb = wordById.get(b.id);
    const score = (w?: MicroReadingWord) => (w?.isPolysemy ? 4 : 0) + (w?.isPriority ? 2 : 0);
    return score(wb) - score(wa);
  });
  const targets = ranked.slice(0, Math.min(2, ranked.length));
  const pool = [...selectedEntries, ...distractorPool];
  const questions: MicroReadingQuestion[] = [];

  targets.forEach((entry, idx) => {
    const meta = wordById.get(entry.id);
    const intel = getKaoyanIntel(entry.w, entry);
    const correctLabel = cleanMeaningLabel(entry, intel?.polysemy?.exam);
    const seenLabels = new Set<string>([normalize(correctLabel), correctLabel]);
    const distractors: string[] = [];

    // If this word is a polysemy trap, include its common literal meaning as a realistic Kaoyan distractor!
    if (intel?.polysemy?.common && normalize(intel.polysemy.common) !== normalize(correctLabel)) {
      distractors.push(intel.polysemy.common);
      seenLabels.add(intel.polysemy.common);
    }

    const shuffledPool = shuffle(pool, seed + idx * 97 + 13);
    for (const item of shuffledPool) {
      if (distractors.length >= 3) break;
      if (item.id === entry.id) continue;
      const label = cleanMeaningLabel(item);
      if (!label || seenLabels.has(label) || seenLabels.has(normalize(label))) continue;
      seenLabels.add(label);
      distractors.push(label);
    }
    for (const fb of FALLBACK_DISTRACTORS) {
      if (distractors.length >= 3) break;
      if (!seenLabels.has(fb)) {
        seenLabels.add(fb);
        distractors.push(fb);
      }
    }

    const options = shuffle([correctLabel, ...distractors.slice(0, 3)], seed + idx * 31 + 7);
    const answerIndex = options.indexOf(correctLabel);
    const explanation = intel?.polysemy
      ? `熟词僻义提示：${entry.w} 常见义为「${intel.polysemy.common}」，但在考研阅读语境中重点考查「${intel.polysemy.exam}」。${intel.polysemy.tip ?? ""}`.trim()
      : `${entry.w} 在本句中意为「${correctLabel}」${meta?.examHint ? `。${meta.examHint}` : "。"}`;

    questions.push({
      id: `mrq-${entry.id}-${idx}`,
      wordId: entry.id,
      word: entry.w,
      prompt: intel?.polysemy
        ? `在本文考研语境中，熟词僻义 “${entry.w}” 最贴切的含义是？`
        : `结合上下文，文中高亮词 “${entry.w}” 最贴切的释义是？`,
      options,
      answerIndex,
      explanation,
    });
  });

  return questions;
}

/**
 * Compose a cohesive ~150-word Kaoyan-style academic micro-reading passage weaving the words
 * studied in the current round. Works 100% offline with guaranteed grammatical English sentences,
 * interactive multi-word highlighting, paragraph-aligned Chinese translations, and 2 mini-checks.
 */
export function generateMicroReading(
  entries: readonly Entry[],
  opts?: MicroReadingOptions,
): MicroReadingPassage | null {
  const uniqueMap = new Map<string, Entry>();
  for (const e of entries) {
    if (e && e.id && e.w.trim() && !uniqueMap.has(e.id)) uniqueMap.set(e.id, e);
  }
  const allEntries = [...uniqueMap.values()];
  if (!allEntries.length) return null;

  const seed = opts?.seed ?? hashSeed(allEntries.map((e) => e.id).join(","));
  const targetWords = Math.max(90, Math.min(220, opts?.targetWords ?? 150));
  const prioritySet = new Set(opts?.priorityIds ?? []);
  const frame = FRAMES[Math.abs(seed) % FRAMES.length];

  // Prioritize: wrong/priority words -> polysemy words -> words with curated exam sentences -> rest.
  // When user clicks "regenerate" (different seed), rotate non-priority items so remaining words get surfaced.
  const scored = allEntries.map((entry, idx) => {
    const intel = getKaoyanIntel(entry.w, entry);
    const poly = isPolysemyWord(entry.w, entry);
    const prio = prioritySet.has(entry.id);
    const score =
      (prio ? 100 : 0) +
      (poly ? 40 : 0) +
      (intel?.sentences.length ? 20 : 0) +
      ((hashSeed(`${entry.id}:${seed}`) % 37) - (idx % 5));
    return { entry, score, poly, prio, intel };
  });
  scored.sort((a, b) => b.score - a.score);

  const openWords = countEnglishWords(frame.openEn);
  const closeWords = countEnglishWords(frame.closeEn);
  // Reserve budget for opening & closing framing sentences (~30 words) so body + frame lands near targetWords (~150).
  const bodyBudget = Math.max(60, targetWords - openWords - closeWords + 18);

  const chosen: {
    entry: Entry;
    poly: boolean;
    prio: boolean;
    en: string;
    zh: string;
    wc: number;
    examHint?: string;
  }[] = [];

  let bodyWordCount = 0;
  for (const item of scored) {
    const picked = pickSentenceForEntry(item.entry, seed + chosen.length);
    // Always include at least 3 sentences (or all entries if < 3), then stop cleanly near the 150-word target.
    if (chosen.length >= 3 && bodyWordCount + picked.wordCount > bodyBudget && bodyWordCount >= Math.max(70, bodyBudget - 26)) {
      continue;
    }
    chosen.push({
      entry: item.entry,
      poly: item.poly,
      prio: item.prio,
      en: picked.en,
      zh: picked.zh,
      wc: picked.wordCount,
      examHint: item.intel?.sentences[0]?.focus ?? item.intel?.polysemy?.tip,
    });
    bodyWordCount += picked.wordCount;
    if (chosen.length >= 12 || bodyWordCount >= bodyBudget + 10) break;
  }

  // Distribute sentences across up to 3 balanced paragraphs.
  const paraCount = chosen.length >= 6 ? 3 : chosen.length >= 3 ? 2 : 1;
  const buckets: typeof chosen[] = Array.from({ length: paraCount }, () => []);
  chosen.forEach((item, idx) => {
    const targetBucket = Math.min(paraCount - 1, Math.floor((idx * paraCount) / chosen.length));
    buckets[targetBucket].push(item);
  });

  const paragraphs: MicroReadingParagraph[] = buckets.map((bucket, pIdx) => {
    const enParts: string[] = [];
    const zhParts: string[] = [];
    const wordIds: string[] = [];

    if (pIdx === 0) {
      enParts.push(frame.openEn);
      zhParts.push(frame.openZh);
    }

    bucket.forEach((item, sIdx) => {
      wordIds.push(item.entry.id);
      const shouldBridge = sIdx > 0 || pIdx > 0;
      if (shouldBridge && (sIdx === 0 || sIdx === 2)) {
        const bridge = frame.bridges[(pIdx * 2 + sIdx + Math.abs(seed)) % frame.bridges.length];
        const joinedEn = bridge.en.endsWith(":")
          ? `${bridge.en} ${item.en}`
          : `${bridge.en} ${lowerLeadingCapital(item.en)}`;
        enParts.push(joinedEn);
        zhParts.push(`${bridge.zh}${item.zh}`);
      } else {
        enParts.push(item.en);
        zhParts.push(item.zh);
      }
    });

    if (pIdx === buckets.length - 1) {
      enParts.push(frame.closeEn);
      zhParts.push(frame.closeZh);
    }

    return {
      en: enParts.join(" "),
      zh: zhParts.join(""),
      wordIds,
    };
  });

  const coveredWords: MicroReadingWord[] = chosen.map((c) => {
    const intel = getKaoyanIntel(c.entry.w, c.entry);
    return {
      id: c.entry.id,
      word: c.entry.w,
      pos: c.entry.senses[0]?.pos ?? "",
      zh: intel?.polysemy?.exam ?? c.entry.senses[0]?.zh ?? "",
      isPolysemy: c.poly,
      isPriority: c.prio,
      examHint: c.examHint,
    };
  });

  const fullText = paragraphs.map((p) => p.en).join(" ");
  const questions = buildQuestions(
    chosen.map((c) => c.entry),
    coveredWords,
    opts?.distractorPool ?? [],
    seed,
  );

  return {
    id: `mr-${seed}-${chosen.length}`,
    title: frame.title,
    titleZh: frame.titleZh,
    theme: frame.theme,
    wordCount: countEnglishWords(fullText),
    paragraphs,
    coveredWords,
    totalCandidates: allEntries.length,
    questions,
  };
}

/** Split an English paragraph into non-overlapping highlighted segments for all covered target words. */
export function tokenizePassage(text: string, words: readonly Pick<MicroReadingWord, "id" | "word">[]): PassageSegment[] {
  if (!text || !words.length) return text ? [{ text }] : [];
  const matches: { start: number; end: number; wordId: string }[] = [];
  for (const w of words) {
    if (!w.word.trim()) continue;
    const base = headwordPattern(w.word);
    const re = new RegExp(base.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      matches.push({ start: m.index, end: m.index + m[0].length, wordId: w.id });
    }
  }
  if (!matches.length) return [{ text }];
  // Prefer earliest start; on ties prefer longer match.
  matches.sort((a, b) => a.start - b.start || b.end - a.end);

  const chosen: typeof matches = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start < cursor) continue;
    chosen.push(m);
    cursor = m.end;
  }

  const out: PassageSegment[] = [];
  let pos = 0;
  for (const m of chosen) {
    if (m.start > pos) out.push({ text: text.slice(pos, m.start) });
    out.push({ text: text.slice(m.start, m.end), wordId: m.wordId });
    pos = m.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}
