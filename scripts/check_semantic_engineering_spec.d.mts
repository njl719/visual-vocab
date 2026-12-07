export declare const EXPECTED_OPEN_ATLAS_COUNT: number;
export declare const EXPECTED_REDBOOK_COUNT: number;
export declare const EXPECTED_SAMPLE_COUNT: number;
export declare const EXPECTED_WEBP_SIZE: number;
export declare const MIN_WEBP_BYTES: number;
export declare const MAX_WEBP_BYTES: number;
export declare const MIN_APPROVED_FLOOR: number;
export declare const DEFAULT_BEST_OF_N_MIN_CANDIDATES: number;
export declare const BEST_OF_5_SELECTION_MODE: string;
export declare const JURY_CRITIQUE_GEN_SELECTION_MODE: string;
export declare const APPROVED_MULTI_STYLES: string[];
export declare const WORD_ATLAS_SOURCE: string;
export declare const ANTONYM_PREFIXES: string[];
export declare const ANTONYM_SUFFIXES: string[];
export declare const EXPLICIT_FALSE_FRIENDS: Map<string, string>;
export declare const SAMPLE_VISUAL_FLAGGED: Map<string, string>;
export declare const BRAND_ASSETS: string[];
export declare const BRAND_TOPICS: string[];
export declare const SFX_CUES: string[];
export declare const SFX_AMBIENCE: string[];

export interface ValidationResult {
  ok: boolean;
  reason?: string | null;
  violations?: string[];
}

export interface MultiValidationResult {
  ok: boolean;
  violations: string[];
}

export interface AntonymMismatchResult {
  mismatch: boolean;
  affix: string | null;
  kind: string | null;
}

export interface WebpDimensions {
  width: number;
  height: number;
  codec: "VP8" | "VP8L" | "VP8X";
}

export interface SamplePackValidationResult {
  ok: boolean;
  metrics: Record<string, number>;
  violations: string[];
}

export interface GateCheck {
  id: string;
  name: string;
  required: boolean;
  status: "PASS" | "FAIL" | "SKIPPED_ABSENT";
  metrics: Record<string, unknown>;
  violations: string[];
}

export interface GateReport {
  ok: boolean;
  schemaVersion: number;
  generatedAt: string;
  mode: "strict-local" | "public-only-degraded" | "full-workspace";
  rootDir: string;
  summary: {
    totalChecks: number;
    passed: number;
    failed: number;
    skipped: number;
    totalViolations: number;
  };
  checks: GateCheck[];
}

export declare function normalizeHeadword(word: string | null | undefined): string;
export declare function normalizeSentenceText(text: string | null | undefined): string;
export declare function cjkBigrams(text: string | null | undefined): Set<string>;
export declare function normPos(pos: string | null | undefined): Set<string>;
export declare function isPureFunctionPos(pos: string | null | undefined): boolean;
export declare function isAntonymAffixMismatch(
  sourceWord: string | null | undefined,
  targetSlug: string | null | undefined,
): AntonymMismatchResult;
export declare function isHumanOrVisualQaTier(matchTier: string | null | undefined): boolean;
export declare function isAutoLexicalTier(matchTier: string | null | undefined): boolean;
export declare function validateFalseFriend(
  word: string | null | undefined,
  source: string | null | undefined,
): { ok: boolean; reason: string | null };
export declare function validateHoldImmutability(
  record: Record<string, unknown>,
  v10HoldSet?: Set<string>,
): { ok: boolean; reason: string | null };
export declare function validateIpaFields(record: Record<string, unknown>): MultiValidationResult;
export declare function extractAtlasMediaSlug(
  url: string | null | undefined,
  expectedSubdir?: string,
): string | null;
export declare function validateAudioExampleBinding(
  wordRecord: Record<string, unknown>,
  openAtlasById: Map<string, { ex?: { en?: string; zh?: string }[] }>,
): MultiValidationResult;
export declare function validateProdVsLocalUrlBoundary(
  wordRecord: Record<string, unknown>,
): MultiValidationResult;
export declare function normalizeStyleTag(styleTag: string | null | undefined): string | null;
export declare function validateBestOfNSelectionEntry(
  entry: Record<string, unknown>,
  options?: { minCandidates?: number; requireBestOfN?: boolean },
): MultiValidationResult;
export declare function validateJuryCritiqueGenEntry(
  entry: Record<string, unknown>,
  options?: { minSearchedCandidates?: number; requireJuryCritiqueGen?: boolean },
): MultiValidationResult;
export declare function validateLedgerEntry(
  item: Record<string, unknown>,
  ctx?: { v10HoldSet?: Set<string>; minCandidates?: number; minSearchedCandidates?: number },
): MultiValidationResult;
export declare function parseWebpDimensions(bytes: Uint8Array): WebpDimensions | null;
export declare function isValidMp3Header(bytes: Uint8Array): boolean;
export declare function validateSampleMediaPackBuffer(
  zipBytes: Uint8Array,
  options?: { expectedWebpSize?: number; maxImageBytes?: number; minImageBytes?: number },
): SamplePackValidationResult;
export declare function validateBlindQuizSourceCode(
  learnSource: string,
  illustrationSource?: string,
): MultiValidationResult;
export declare function validateGitignoreRules(gitignoreText: string): MultiValidationResult;
export declare function validateTrackedFilesBoundary(trackedPaths: string[]): MultiValidationResult;
export declare function runSemanticEngineeringGate(options?: {
  rootDir?: string;
  strictLocal?: boolean;
}): GateReport;
export declare function formatHumanReport(report: GateReport): string;
