// Self-contained so server-side regression tests can import it without
// pulling in the browser API client. The unions below intentionally mirror
// client/src/lib/api.ts (ExpenseCategory, KfsField, KfsValue, Provenance);
// both sides are pinned by tests/safetyRegression.test.ts.

export const EXPENSE_CATEGORIES = [
  'rent',
  'food',
  'utilities',
  'transport',
  'medicines',
  'education',
  'existing_emi',
  'other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const KFS_FIELD_NAMES = [
  'lender',
  'principal',
  'interestRate',
  'apr',
  'tenure',
  'emi',
  'processingFee',
  'hasRepaymentSchedule',
] as const;

export type KfsField = (typeof KFS_FIELD_NAMES)[number];
export type KfsValue = string | number | boolean | null;
export type Provenance = 'extracted' | 'user_edited';

/** How long a deleted expense can be restored, in milliseconds. */
export const UNDO_WINDOW_MS = 8000;

/** Storage key namespace for per-document "confirmed unchanged" field sets. */
export function confirmedFieldsKey(documentId: number): string {
  return `arthacheck:kfs:confirmed:${documentId}`;
}

export type ExpenseSnapshot = {
  profileId: number;
  category: ExpenseCategory;
  amount: number;
  isExistingEmi: boolean;
};

export function buildExpenseSnapshot(args: {
  profileId: number;
  category: string;
  amount: number;
  isExistingEmi: boolean;
}): ExpenseSnapshot {
  return {
    profileId: args.profileId,
    category: (EXPENSE_CATEGORIES as readonly string[]).includes(args.category)
      ? (args.category as ExpenseCategory)
      : 'other',
    amount: args.amount,
    isExistingEmi: args.isExistingEmi,
  };
}

export function snapshotLabel(snapshot: Pick<ExpenseSnapshot, 'category' | 'amount'>): string {
  return `${snapshot.category.replace(/_/g, ' ')} ₹${snapshot.amount.toLocaleString('en-IN')}`;
}

export type ProvenanceView = 'missing' | 'from-document' | 'edited' | 'confirmed';

export function provenanceView(
  provenance: Provenance | null,
  confirmedUnchanged: boolean,
): ProvenanceView {
  if (provenance === null || provenance === undefined) return 'missing';
  if (provenance === 'extracted') return 'from-document';
  return confirmedUnchanged ? 'confirmed' : 'edited';
}

export function provenanceLabel(view: ProvenanceView): string {
  switch (view) {
    case 'missing':
      return 'Not entered';
    case 'from-document':
      return 'From your document — not yet checked';
    case 'edited':
      return 'Edited by you';
    case 'confirmed':
      return 'Confirmed — matches your document';
  }
}

/**
 * Decide whether saving a draft counts as an explicit confirmation of the
 * loaded candidate or as an edit. Compares normalized values (and tenure unit).
 * A candidate with no value can never be "confirmed" — entering one is an edit.
 */
export function resolveSaveKind(args: {
  candidateValue: KfsValue;
  candidateUnit: string | null;
  draftValue: string;
  draftUnit: string;
}): 'confirmed' | 'edited' {
  const { candidateValue, candidateUnit, draftValue, draftUnit } = args;
  if (candidateValue === null || candidateValue === undefined) return 'edited';

  const draft = draftValue.trim();
  if (typeof candidateValue === 'boolean') {
    return String(candidateValue) === draft ? 'confirmed' : 'edited';
  }
  if (typeof candidateValue === 'number') {
    if (draft === '' || !Number.isFinite(Number(draft))) return 'edited';
    if (Number(draft) !== candidateValue) return 'edited';
    // Tenure-like values also require the same unit (case-insensitive).
    if (candidateUnit === null) return 'confirmed';
    return draftUnit.toLowerCase() === candidateUnit.toLowerCase() ? 'confirmed' : 'edited';
  }
  return candidateValue.trim() === draft ? 'confirmed' : 'edited';
}

export interface ConfirmedStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Read the set of fields confirmed-unchanged for a document. Unknown entries are ignored. */
export function loadConfirmedFields(store: ConfirmedStore, documentId: number): KfsField[] {
  let raw: string | null = null;
  try {
    raw = store.getItem(confirmedFieldsKey(documentId));
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is KfsField =>
        typeof entry === 'string' && (KFS_FIELD_NAMES as readonly string[]).includes(entry),
    );
  } catch {
    return [];
  }
}

export function saveConfirmedFields(
  store: ConfirmedStore,
  documentId: number,
  fields: KfsField[],
): void {
  try {
    store.setItem(confirmedFieldsKey(documentId), JSON.stringify(fields));
  } catch {
    // Confirmed state is a convenience; a storage failure must never block saving.
  }
}

export function clearConfirmedFields(store: ConfirmedStore, documentId: number): void {
  try {
    store.removeItem(confirmedFieldsKey(documentId));
  } catch {
    // Best effort only.
  }
}
