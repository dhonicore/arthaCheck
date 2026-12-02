/**
 * Opaque check-session store (Phase 2 foundation).
 *
 * One tab-scoped session per loan check. The URL carries only the opaque
 * `[id]`; every financial figure lives in `sessionStorage` and never in the
 * address bar. Raw documents, pasted message text, uploaded file bytes and
 * salary/budget inputs are never persisted here — only eligible loan inputs,
 * sanitized verification state, sanitized audit findings, insurance and
 * sample/comparison provenance.
 *
 * Missing, expired or corrupted entries resolve to `null` so routes render an
 * honest empty state instead of fabricated figures.
 */
import type { AuditResponse } from "./m8-types";
import type { ReviewFieldName } from "./review-fields";

export const CHECK_SESSION_VERSION = 1;
export const COMPARE_DRAFT_VERSION = 1;
export const LATEST_CHECK_KEY = "arthacheck.check.latest";
export const COMPARE_DRAFT_KEY = "arthacheck.compare.current";

const CHECK_KEY_PREFIX = "arthacheck.check.";
/** Opaque ids: UUIDs we mint plus short nanoid-style ids (tolerant reader). */
const ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export interface CheckLoanInputs {
  principal: number | null;
  emi: number | null;
  tenure: number | null;
  deductions: number | null;
  advertisedRate: number | null;
}

export interface CheckSession {
  version: typeof CHECK_SESSION_VERSION;
  id: string;
  createdAt: number;
  updatedAt: number;
  loan: CheckLoanInputs;
  /** Required fields still awaiting one-tap confirmation. Empty = verified. */
  uncertain: ReviewFieldName[];
  reviewVersion: number;
  confirmed: boolean;
  /** Sanitized audit only (see `sanitizeAuditForSession`). Never raw text. */
  audit: AuditResponse | null;
  insurancePremium: number | null;
  sampleLoan: boolean;
}

export interface OfferDraftValues {
  principal: number | null;
  emi: number | null;
  tenure: number | null;
  deductions: number | null;
  foreclosurePenalty: number | null;
}

export interface CompareDraft {
  version: typeof COMPARE_DRAFT_VERSION;
  left: OfferDraftValues;
  right: OfferDraftValues;
  editedLeft: boolean;
  editedRight: boolean;
  updatedAt: number;
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isCheckId(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const id = raw.trim();
  if (!ID_PATTERN.test(id)) return false;
  if (id === "latest" || id === "current") return false;
  return true;
}

export function mintCheckId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the Math.random fallback below.
  }
  const bytes = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, "0"),
  ).join("");
  return `${bytes.slice(0, 8)}-${bytes.slice(8, 12)}-${bytes.slice(12, 16)}-${bytes.slice(16, 20)}-${bytes.slice(20, 32)}`;
}

function checkKey(id: string): string {
  return `${CHECK_KEY_PREFIX}${id}`;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function toPositiveOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

function toNonNegativeOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 0 ? rounded : null;
}

const KNOWN_UNCERTAIN: readonly string[] = [
  "principal",
  "emi",
  "tenure",
  "deductions",
  "advertised_rate",
  "processing_fee",
  "bundled_insurance",
  "foreclosure_penalty",
  "cooling_off",
];

function sanitizeUncertain(raw: unknown): ReviewFieldName[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry === "string" && KNOWN_UNCERTAIN.includes(entry)) {
      seen.add(entry);
    }
  }
  return [...seen] as ReviewFieldName[];
}

/**
 * Keep only the sanitized audit surface. Drops unknown top-level keys so a
 * future backend field can never smuggle personal data into the session.
 */
export function sanitizeAuditForSession(raw: unknown): AuditResponse | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.fields !== "object" || candidate.fields === null) return null;
  if (!Array.isArray(candidate.flags)) return null;
  if (!Array.isArray(candidate.deterministic_checks)) return null;
  if (typeof candidate.source_label !== "string") return null;
  return {
    fields: candidate.fields,
    flags: candidate.flags,
    deterministic_checks: candidate.deterministic_checks,
    source_label: candidate.source_label,
    source_type: candidate.source_type,
    ai_status: candidate.ai_status,
    notes: Array.isArray(candidate.notes) ? candidate.notes : [],
  } as AuditResponse;
}

function toRateOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  // Advertised rates are fractional percents (e.g. 12.5) — never round them.
  if (value <= 0 || value > 100) return null;
  return value;
}

function sanitizeLoan(raw: unknown): CheckLoanInputs {
  const source = (raw ?? {}) as Record<string, unknown>;
  return {
    principal: toPositiveOrNull(source.principal),
    emi: toPositiveOrNull(source.emi),
    tenure: toPositiveOrNull(source.tenure),
    deductions: toNonNegativeOrNull(source.deductions),
    advertisedRate: toRateOrNull(source.advertisedRate),
  };
}

function sanitizeOffer(raw: unknown): OfferDraftValues | null {
  if (typeof raw !== "object" || raw === null) return null;
  const source = raw as Record<string, unknown>;
  return {
    principal: toPositiveOrNull(source.principal),
    emi: toPositiveOrNull(source.emi),
    tenure: toPositiveOrNull(source.tenure),
    deductions: toNonNegativeOrNull(source.deductions),
    foreclosurePenalty: toNonNegativeOrNull(source.foreclosurePenalty),
  };
}

export function parseCheckSession(raw: unknown): CheckSession | null {
  if (typeof raw !== "object" || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== CHECK_SESSION_VERSION) return null;
  if (!isCheckId(candidate.id)) return null;
  if (typeof candidate.createdAt !== "number" || typeof candidate.updatedAt !== "number") {
    return null;
  }
  const id = candidate.id as string;
  return {
    version: CHECK_SESSION_VERSION,
    id,
    createdAt: candidate.createdAt,
    updatedAt: candidate.updatedAt,
    loan: sanitizeLoan(candidate.loan),
    uncertain: sanitizeUncertain(candidate.uncertain),
    reviewVersion:
      typeof candidate.reviewVersion === "number" && Number.isFinite(candidate.reviewVersion)
        ? Math.max(0, Math.floor(candidate.reviewVersion))
        : 0,
    confirmed: candidate.confirmed === true,
    audit: sanitizeAuditForSession(candidate.audit),
    insurancePremium: toNonNegativeOrNull(candidate.insurancePremium),
    sampleLoan: candidate.sampleLoan === true,
  };
}

export function parseCompareDraft(raw: unknown): CompareDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== COMPARE_DRAFT_VERSION) return null;
  const left = sanitizeOffer(candidate.left);
  const right = sanitizeOffer(candidate.right);
  if (!left || !right) return null;
  if (typeof candidate.updatedAt !== "number") return null;
  return {
    version: COMPARE_DRAFT_VERSION,
    left,
    right,
    editedLeft: candidate.editedLeft === true,
    editedRight: candidate.editedRight === true,
    updatedAt: candidate.updatedAt,
  };
}

export function createCheckSession(
  loan: Partial<CheckLoanInputs> = {},
  options: { sampleLoan?: boolean; id?: string } = {},
): CheckSession {
  const id = options.id && isCheckId(options.id) ? options.id : mintCheckId();
  const now = Date.now();
  const session: CheckSession = {
    version: CHECK_SESSION_VERSION,
    id,
    createdAt: now,
    updatedAt: now,
    loan: sanitizeLoan(loan),
    uncertain: [],
    reviewVersion: 0,
    confirmed: false,
    audit: null,
    insurancePremium: null,
    sampleLoan: options.sampleLoan === true,
  };
  const store = storage();
  if (store) {
    try {
      store.setItem(checkKey(id), JSON.stringify(session));
      store.setItem(LATEST_CHECK_KEY, id);
    } catch {
      // Storage can be disabled; callers keep working in-memory.
    }
  }
  return session;
}

export function loadCheckSession(id: string): CheckSession | null {
  if (!isCheckId(id)) return null;
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(checkKey(id));
    if (!raw) return null;
    return parseCheckSession(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCheckSession(session: CheckSession): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(
      checkKey(session.id),
      JSON.stringify({ ...session, updatedAt: Date.now() }),
    );
  } catch {
    // Ignore quota/permission errors; the live UI keeps working.
  }
}

export function latestCheckId(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(LATEST_CHECK_KEY);
    return raw && isCheckId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function loadCompareDraft(): CompareDraft | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(COMPARE_DRAFT_KEY);
    if (!raw) return null;
    return parseCompareDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCompareDraft(draft: CompareDraft): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(COMPARE_DRAFT_KEY, JSON.stringify({ ...draft, updatedAt: Date.now() }));
  } catch {
    // Ignore quota/permission errors.
  }
}

/** Route helpers carry the opaque id only — never figures or personal data. */
export function checkCostHref(id: string): string {
  return `/check/${id}/cost`;
}

export function checkRisksHref(id: string): string {
  return `/check/${id}/risks`;
}

export function checkBudgetHref(id: string): string {
  return `/check/${id}/budget`;
}

export const COMPARE_ROUTE = "/compare";

/** True while the id is well-formed but has no restorable session. */
export function isMissingSession(id: string): boolean {
  return isCheckId(id) && loadCheckSession(id) === null;
}

export { isPositiveInt, isNonNegativeInt };
