-- ArthaCheck Day 2 schema. Amounts are whole rupees stored as INTEGER.

CREATE TABLE IF NOT EXISTS profile (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  monthly_income  INTEGER NOT NULL CHECK (monthly_income >= 0),
  planned_savings INTEGER NOT NULL CHECK (planned_savings >= 0),
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expense (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id      INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  category        TEXT NOT NULL,
  amount          INTEGER NOT NULL CHECK (amount >= 0),
  is_existing_emi INTEGER NOT NULL DEFAULT 0 CHECK (is_existing_emi IN (0, 1))
);

CREATE TABLE IF NOT EXISTS loan_document (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  original_name     TEXT NOT NULL,
  uploaded_at       TEXT NOT NULL DEFAULT (datetime('now')),
  text_extracted_at TEXT,
  file_path         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS loan_field (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id    INTEGER NOT NULL REFERENCES loan_document(id) ON DELETE CASCADE,
  field_name     TEXT NOT NULL,
  value          TEXT NOT NULL,
  unit           TEXT,
  provenance     TEXT NOT NULL CHECK (provenance IN ('extracted', 'user_edited')),
  source_snippet TEXT,
  confidence     TEXT NOT NULL CHECK (confidence IN ('high', 'medium', 'low'))
);

-- Optional, anonymous scheme-screening answers. No identity or document data is stored.
CREATE TABLE IF NOT EXISTS scheme_profile (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  answers_json TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_expense_profile ON expense(profile_id);
CREATE INDEX IF NOT EXISTS idx_loan_field_document ON loan_field(document_id);
