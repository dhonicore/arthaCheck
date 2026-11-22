import type { Db } from './index';
import type { ExpenseInput } from '../services/validation';

export type BudgetProfile = {
  id: number;
  monthlyIncome: number;
  plannedSavings: number;
  createdAt: string;
};

export type StoredExpense = {
  id: number;
  profileId: number;
  /** Validated on write; older local demo rows may use a legacy label. */
  category: string;
  amount: number;
  isExistingEmi: boolean;
};

type ProfileRow = {
  id: number;
  monthly_income: number;
  planned_savings: number;
  created_at: string;
};

type ExpenseRow = {
  id: number;
  profile_id: number;
  category: string;
  amount: number;
  is_existing_emi: number;
};

function toProfile(row: ProfileRow): BudgetProfile {
  return {
    id: row.id,
    monthlyIncome: row.monthly_income,
    plannedSavings: row.planned_savings,
    createdAt: row.created_at,
  };
}

function toExpense(row: ExpenseRow): StoredExpense {
  return {
    id: row.id,
    profileId: row.profile_id,
    category: row.category,
    amount: row.amount,
    isExistingEmi: row.is_existing_emi === 1,
  };
}

export function getProfile(db: Db, id: number): BudgetProfile | undefined {
  const row = db.prepare('SELECT * FROM profile WHERE id = ?').get(id) as ProfileRow | undefined;
  return row ? toProfile(row) : undefined;
}

export function getLatestProfile(db: Db): BudgetProfile | undefined {
  const row = db
    .prepare('SELECT * FROM profile ORDER BY id DESC LIMIT 1')
    .get() as ProfileRow | undefined;
  return row ? toProfile(row) : undefined;
}

export function createProfile(
  db: Db,
  input: { monthlyIncome: number; plannedSavings: number },
): BudgetProfile {
  const result = db
    .prepare('INSERT INTO profile (monthly_income, planned_savings) VALUES (?, ?)')
    .run(input.monthlyIncome, input.plannedSavings);
  return getProfile(db, Number(result.lastInsertRowid)) as BudgetProfile;
}

export function updateProfile(
  db: Db,
  id: number,
  input: { monthlyIncome: number; plannedSavings: number },
): BudgetProfile | undefined {
  const result = db
    .prepare('UPDATE profile SET monthly_income = ?, planned_savings = ? WHERE id = ?')
    .run(input.monthlyIncome, input.plannedSavings, id);
  return result.changes === 0 ? undefined : getProfile(db, id);
}

export function listExpenses(db: Db, profileId: number): StoredExpense[] {
  const rows = db
    .prepare('SELECT * FROM expense WHERE profile_id = ? ORDER BY id')
    .all(profileId) as ExpenseRow[];
  return rows.map(toExpense);
}

export function getExpense(db: Db, id: number): StoredExpense | undefined {
  const row = db.prepare('SELECT * FROM expense WHERE id = ?').get(id) as ExpenseRow | undefined;
  return row ? toExpense(row) : undefined;
}

export function createExpense(db: Db, profileId: number, input: ExpenseInput): StoredExpense {
  const result = db
    .prepare(
      'INSERT INTO expense (profile_id, category, amount, is_existing_emi) VALUES (?, ?, ?, ?)',
    )
    .run(profileId, input.category, input.amount, input.isExistingEmi ? 1 : 0);
  return getExpense(db, Number(result.lastInsertRowid)) as StoredExpense;
}

export function updateExpense(
  db: Db,
  id: number,
  input: ExpenseInput,
): StoredExpense | undefined {
  const result = db
    .prepare('UPDATE expense SET category = ?, amount = ?, is_existing_emi = ? WHERE id = ?')
    .run(input.category, input.amount, input.isExistingEmi ? 1 : 0, id);
  return result.changes === 0 ? undefined : getExpense(db, id);
}

export function deleteExpense(db: Db, id: number): boolean {
  return db.prepare('DELETE FROM expense WHERE id = ?').run(id).changes > 0;
}

export type LoanDocument = {
  id: number;
  originalName: string;
  uploadedAt: string;
  textExtractedAt: string | null;
  /** Random filename inside the configured upload directory. */
  filePath: string;
};

type LoanDocumentRow = {
  id: number;
  original_name: string;
  uploaded_at: string;
  text_extracted_at: string | null;
  file_path: string;
};

function toLoanDocument(row: LoanDocumentRow): LoanDocument {
  return {
    id: row.id,
    originalName: row.original_name,
    uploadedAt: row.uploaded_at,
    textExtractedAt: row.text_extracted_at,
    filePath: row.file_path,
  };
}

export function createLoanDocument(
  db: Db,
  input: { originalName: string; filePath: string; textExtractedAt: string | null },
): LoanDocument {
  const result = db
    .prepare(
      'INSERT INTO loan_document (original_name, text_extracted_at, file_path) VALUES (?, ?, ?)',
    )
    .run(input.originalName, input.textExtractedAt, input.filePath);
  return getLoanDocument(db, Number(result.lastInsertRowid)) as LoanDocument;
}

export function getLoanDocument(db: Db, id: number): LoanDocument | undefined {
  const row = db.prepare('SELECT * FROM loan_document WHERE id = ?').get(id) as
    | LoanDocumentRow
    | undefined;
  return row ? toLoanDocument(row) : undefined;
}

export function deleteLoanDocument(db: Db, id: number): boolean {
  return db.prepare('DELETE FROM loan_document WHERE id = ?').run(id).changes > 0;
}

export type LoanField = {
  id: number;
  documentId: number;
  fieldName: string;
  value: string;
  unit: string | null;
  provenance: string;
  sourceSnippet: string | null;
  confidence: string | null;
};

type LoanFieldRow = {
  id: number;
  document_id: number;
  field_name: string;
  value: string;
  unit: string | null;
  provenance: string;
  source_snippet: string | null;
  confidence: string | null;
};

function toLoanField(row: LoanFieldRow): LoanField {
  return {
    id: row.id,
    documentId: row.document_id,
    fieldName: row.field_name,
    value: row.value,
    unit: row.unit,
    provenance: row.provenance,
    sourceSnippet: row.source_snippet,
    confidence: row.confidence,
  };
}

export function createLoanField(
  db: Db,
  input: {
    documentId: number;
    fieldName: string;
    value: string;
    unit: string | null;
    provenance: string;
    sourceSnippet: string | null;
    confidence: string | null;
  },
): LoanField {
  const result = db
    .prepare(
      `INSERT INTO loan_field
        (document_id, field_name, value, unit, provenance, source_snippet, confidence)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.documentId,
      input.fieldName,
      input.value,
      input.unit,
      input.provenance,
      input.sourceSnippet,
      input.confidence,
    );
  const row = db.prepare('SELECT * FROM loan_field WHERE id = ?').get(result.lastInsertRowid) as
    | LoanFieldRow
    | undefined;
  return toLoanField(row as LoanFieldRow);
}

export function listLoanFields(db: Db, documentId: number): LoanField[] {
  const rows = db
    .prepare('SELECT * FROM loan_field WHERE document_id = ? ORDER BY id')
    .all(documentId) as LoanFieldRow[];
  return rows.map(toLoanField);
}

export type SchemeProfile = {
  id: number;
  answers: Record<string, string>;
  createdAt: string;
};

type SchemeProfileRow = {
  id: number;
  answers_json: string;
  created_at: string;
};

export function createSchemeProfile(db: Db, answers: Record<string, string>): SchemeProfile {
  const result = db
    .prepare('INSERT INTO scheme_profile (answers_json) VALUES (?)')
    .run(JSON.stringify(answers));
  const row = db.prepare('SELECT * FROM scheme_profile WHERE id = ?').get(result.lastInsertRowid) as
    | SchemeProfileRow
    | undefined;
  return {
    id: row?.id as number,
    answers: JSON.parse(row?.answers_json ?? '{}') as Record<string, string>,
    createdAt: row?.created_at as string,
  };
}

export function getLatestSchemeProfile(db: Db): SchemeProfile | undefined {
  const row = db
    .prepare('SELECT * FROM scheme_profile ORDER BY id DESC LIMIT 1')
    .get() as SchemeProfileRow | undefined;
  if (!row) return undefined;
  return {
    id: row.id,
    answers: JSON.parse(row.answers_json) as Record<string, string>,
    createdAt: row.created_at,
  };
}

export function getLoanField(db: Db, documentId: number, fieldName: string): LoanField | undefined {
  const row = db
    .prepare('SELECT * FROM loan_field WHERE document_id = ? AND field_name = ?')
    .get(documentId, fieldName) as LoanFieldRow | undefined;
  return row ? toLoanField(row) : undefined;
}

/** Explicit user confirmation/edit: replaces the stored value and marks it user_edited. */
export function saveLoanField(
  db: Db,
  input: {
    documentId: number;
    fieldName: string;
    value: string;
    unit: string | null;
    provenance: string;
    sourceSnippet: string | null;
    confidence: string;
  },
): LoanField {
  const existing = getLoanField(db, input.documentId, input.fieldName);
  if (!existing) return createLoanField(db, input);

  db.prepare(
    `UPDATE loan_field
       SET value = ?, unit = ?, provenance = ?, source_snippet = ?, confidence = ?
     WHERE id = ?`,
  ).run(
    input.value,
    input.unit,
    input.provenance,
    input.sourceSnippet,
    input.confidence,
    existing.id,
  );
  return getLoanField(db, input.documentId, input.fieldName) as LoanField;
}
