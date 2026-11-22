import { describe, expect, it } from 'vitest';
import { createDatabase } from '../src/db';

describe('SQLite Day 2 schema', () => {
  it('creates profile, expense, loan_document and loan_field tables', () => {
    const db = createDatabase(':memory:');
    const rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];
    expect(rows.map((row) => row.name).sort()).toEqual([
      'expense',
      'loan_document',
      'loan_field',
      'profile',
      'scheme_profile',
    ]);
    db.close();
  });

  it('stores rupee amounts as integers and links expenses to a profile', () => {
    const db = createDatabase(':memory:');
    const columns = db.prepare('PRAGMA table_info(expense)').all() as {
      name: string;
      type: string;
    }[];
    expect(columns.find((column) => column.name === 'amount')?.type).toBe('INTEGER');

    db.prepare('INSERT INTO profile (monthly_income, planned_savings) VALUES (?, ?)').run(
      50000,
      5000,
    );
    db.prepare('INSERT INTO expense (profile_id, category, amount) VALUES (?, ?, ?)').run(
      1,
      'rent',
      15000,
    );
    const row = db.prepare('SELECT amount FROM expense WHERE profile_id = 1').get() as {
      amount: number;
    };
    expect(row.amount).toBe(15000);
    db.close();
  });
});
