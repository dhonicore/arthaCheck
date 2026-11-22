const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type HealthResponse = {
  status: string;
  service: string;
  time: string;
};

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

export type ReviewCandidate = {
  field: KfsField;
  value: KfsValue;
  unit: string | null;
  sourceSnippet: string | null;
  confidence: 'high' | 'medium' | 'low' | null;
  note: string | null;
  provenance: Provenance | null;
};

export type UploadedDocument = {
  id: number;
  originalName: string;
  uploadedAt: string;
  textExtractedAt: string | null;
  hasText: boolean;
  message: string;
};

export type BudgetProfile = {
  id: number;
  monthlyIncome: number;
  plannedSavings: number;
  createdAt: string;
};

export type StoredExpense = {
  id: number;
  profileId: number;
  category: string;
  amount: number;
  isExistingEmi: boolean;
};

export type BudgetTotals = {
  monthlyIncome: number;
  essentialExpenses: number;
  existingEmis: number;
  plannedSavings: number;
};

export type BudgetView = BudgetProfile & {
  expenses: StoredExpense[];
  totals: BudgetTotals;
  /** Calculated by the server, never recomputed here. */
  currentSurplus: number;
};

export type BudgetInput = { monthlyIncome: number; plannedSavings: number };
export type ExpenseInput = {
  category: ExpenseCategory;
  amount: number;
  isExistingEmi: boolean;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the API. Start it with npm run dev.', 0);
  }

  if (response.status === 204) return undefined as T;

  if (!response.ok) {
    let message = `The API returned HTTP ${response.status}`;
    try {
      const body: unknown = await response.json();
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'string'
      ) {
        message = body.error;
      }
    } catch {
      // Keep the generic status message when the error body is not JSON.
    }
    throw new ApiError(message, response.status);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError('The API returned an invalid response', response.status);
  }
}

function isBudgetView(value: unknown): value is BudgetView {
  if (typeof value !== 'object' || value === null) return false;
  const view = value as Record<string, unknown>;
  const totals = view.totals as Record<string, unknown> | undefined;
  return (
    typeof view.id === 'number' &&
    typeof view.monthlyIncome === 'number' &&
    typeof view.plannedSavings === 'number' &&
    typeof view.currentSurplus === 'number' &&
    Array.isArray(view.expenses) &&
    typeof totals === 'object' &&
    totals !== null &&
    ['monthlyIncome', 'essentialExpenses', 'existingEmis', 'plannedSavings'].every(
      (key) => typeof totals[key] === 'number',
    )
  );
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>('/health', { signal });
}

function jsonRequest(method: string, body: unknown, signal?: AbortSignal): RequestInit {
  return {
    method,
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

/** Returns null when no budget profile exists yet. */
export async function getBudget(signal?: AbortSignal): Promise<BudgetView | null> {
  let data: unknown;
  try {
    data = await request<unknown>('/budget', { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
  if (!isBudgetView(data)) throw new ApiError('Unexpected budget response shape', 200);
  return data;
}

export function createBudget(input: BudgetInput, signal?: AbortSignal): Promise<BudgetProfile> {
  return request<BudgetProfile>('/budget', jsonRequest('POST', input, signal));
}

export function updateBudget(
  id: number,
  input: BudgetInput,
  signal?: AbortSignal,
): Promise<BudgetView> {
  return request<BudgetView>(`/budget/${id}`, jsonRequest('PUT', input, signal));
}

export function addExpense(
  profileId: number,
  input: ExpenseInput,
  signal?: AbortSignal,
): Promise<StoredExpense> {
  return request<StoredExpense>(`/budget/${profileId}/expenses`, jsonRequest('POST', input, signal));
}

export function updateExpense(
  id: number,
  input: ExpenseInput,
  signal?: AbortSignal,
): Promise<StoredExpense> {
  return request<StoredExpense>(`/expenses/${id}`, jsonRequest('PUT', input, signal));
}

export function deleteExpense(id: number, signal?: AbortSignal): Promise<void> {
  return request<void>(`/expenses/${id}`, { method: 'DELETE', signal });
}

export function uploadDocument(file: File, signal?: AbortSignal): Promise<UploadedDocument> {
  const form = new FormData();
  form.append('file', file);
  return request<UploadedDocument>('/documents', { method: 'POST', body: form, signal });
}

export function getCandidates(
  documentId: number,
  signal?: AbortSignal,
): Promise<{ documentId: number; candidates: ReviewCandidate[] }> {
  return request<{ documentId: number; candidates: ReviewCandidate[] }>(
    `/documents/${documentId}/candidates`,
    { signal },
  );
}

export function saveCandidate(
  documentId: number,
  field: KfsField,
  payload: { value: KfsValue; unit?: string | null },
  signal?: AbortSignal,
): Promise<ReviewCandidate> {
  return request<ReviewCandidate>(
    `/documents/${documentId}/candidates/${field}`,
    jsonRequest('PUT', payload, signal),
  );
}

export function deleteDocument(id: number, signal?: AbortSignal): Promise<void> {
  return request<void>(`/documents/${id}`, { method: 'DELETE', signal });
}

export const KFS_STORAGE_KEY = 'arthacheck:kfs:lastDocument';

export type LoanImpact = {
  documentId: number;
  budgetId: number;
  inputs: {
    monthlyIncome: number;
    essentialExpenses: number;
    existingEmis: number;
    plannedSavings: number;
    newEmi: number;
  };
  formulas: {
    currentSurplus: string;
    surplusAfterLoan: string;
    emiBurden: string;
  };
  currentSurplus: number;
  surplusAfterLoan: number;
  emiBurden: number | null;
  signal: { kind: 'deficit' | 'informational'; shortfall: number };
};

export function getLoanImpact(documentId: number, signal?: AbortSignal): Promise<LoanImpact> {
  return request<LoanImpact>(`/impact/${documentId}`, { signal });
}

export type SchemeProfileField = {
  label: string;
  type: 'text' | 'select';
  options?: string[];
  optional: true;
  why: string;
};

export type Scheme = {
  id: string;
  name: { en: string; kn: string };
  sourceUrl: string;
  sourceStatus: string;
  lastReviewed: string;
  verification: { status: string; note: string };
  profileFields: string[];
  rules: Array<{ field: string; operator: string; value: string | string[]; reasonKey: string; verified: boolean }>;
  officialOnlyChecks: string[];
};

export type Catalogue = {
  catalogueVersion: string;
  reviewDate: string;
  caveat: string;
  verificationNote: string;
  profileFields: Record<string, SchemeProfileField>;
  schemes: Scheme[];
};

export type SchemeProfile = {
  id: number;
  answers: Record<string, string>;
  createdAt: string;
};

export function getCatalogue(signal?: AbortSignal): Promise<Catalogue> {
  return request<Catalogue>('/schemes/catalogue', { signal });
}

export async function getSchemeProfile(signal?: AbortSignal): Promise<SchemeProfile | null> {
  try {
    return await request<SchemeProfile>('/schemes/profile', { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function saveSchemeProfile(
  answers: Record<string, string>,
  signal?: AbortSignal,
): Promise<SchemeProfile> {
  return request<SchemeProfile>('/schemes/profile', jsonRequest('POST', answers, signal));
}

export type SchemeResult = {
  schemeId: string;
  status: 'possible_match' | 'needs_information' | 'not_matched' | 'information_only';
  statusLabel: string;
  tone: 'positive' | 'warning' | 'negative' | 'neutral';
  why: string[];
  unverifiedNotice: string | null;
  passed: Array<{ reason: string; reasonKey: string; field: string }>;
  failed: Array<{ reason: string; reasonKey: string; field: string }>;
  missingFacts: string[];
  officialOnlyChecks: string[];
  sourceUrl: string;
  lastReviewed: string;
  verificationStatus: 'unverified' | 'verified';
  explanation: string;
};

export function getSchemeResults(signal?: AbortSignal): Promise<{
  catalogueVersion: string;
  reviewDate: string;
  results: SchemeResult[];
}> {
  return request<{ catalogueVersion: string; reviewDate: string; results: SchemeResult[] }>(
    '/schemes/results',
    { signal },
  );
}

export type DeletionSummary = {
  profiles: number;
  expenses: number;
  loanDocuments: number;
  loanFields: number;
  schemeProfiles: number;
  filesRemoved: number;
  fileFailures: string[];
};

export function deleteLocalData(signal?: AbortSignal): Promise<DeletionSummary> {
  return request<DeletionSummary>('/privacy/data', { method: 'DELETE', signal });
}
