import { describe, expect, it } from 'vitest';
import { KFS_FIELDS, parseKfsText, type KfsField } from '../src/services/kfsParser';
import { KFS_TEXT_A, KFS_TEXT_B } from './kfsFixtures';

describe('deterministic KFS candidate parser', () => {
  it('parses the formal ₹ / comma / % / months fixture', () => {
    const result = parseKfsText(KFS_TEXT_A);
    expect(result.lender.value).toBe('Example Finance Bank');
    expect(result.principal.value).toBe(100000);
    expect(result.interestRate.value).toBe(12);
    expect(result.apr.value).toBe(13.1);
    expect(result.tenure.value).toBe(36);
    expect(result.tenure.unit).toBe('months');
    expect(result.emi.value).toBe(3321);
    expect(result.processingFee.value).toBe(2500);
    expect(result.hasRepaymentSchedule.value).toBe(true);
    expect(result.interestRate.value).not.toBe(result.apr.value);

    for (const field of KFS_FIELDS) {
      expect(result[field].sourceSnippet).toBeTruthy();
      expect(['high', 'medium', 'low']).toContain(result[field].confidence);
    }
  });

  it('parses the differently formatted INR / Rs / % / years fixture', () => {
    const result = parseKfsText(KFS_TEXT_B);
    expect(result.lender.value).toBe('Demo Lending Co');
    expect(result.principal.value).toBe(75000);
    expect(result.interestRate.value).toBe(10.5);
    expect(result.apr.value).toBe(11.25);
    expect(result.tenure.value).toBe(2);
    expect(result.tenure.unit).toBe('years');
    expect(result.emi.value).toBe(3470);
    expect(result.processingFee.value).toBe(1000);
    expect(result.hasRepaymentSchedule.value).toBe(true);
  });

  it('handles ₹, Indian comma grouping, INR and Rs. currency formats', () => {
    expect(parseKfsText('Loan Amount: ₹1,00,000').principal.value).toBe(100000);
    expect(parseKfsText('Loan Amount: INR 75,000').principal.value).toBe(75000);
    expect(parseKfsText('Monthly installment: Rs. 3,470').emi.value).toBe(3470);
  });

  it('requires % for rate values and keeps interest rate separate from APR', () => {
    expect(parseKfsText('Rate of Interest: 12.5%').interestRate.value).toBe(12.5);
    expect(parseKfsText('Rate of Interest: 12.5').interestRate.value).toBeNull();
    const onlyRate = parseKfsText('Rate of Interest: 12%. Loan Amount: ₹1,00,000.');
    expect(onlyRate.interestRate.value).toBe(12);
    expect(onlyRate.apr.value).toBeNull();
    expect(onlyRate.emi.value).toBeNull();
  });

  it('returns null with no snippet or confidence for missing fields', () => {
    const result = parseKfsText('Lender: Small Bank. EMI: ₹4,000.');
    expect(result.lender.value).toBe('Small Bank');
    expect(result.emi.value).toBe(4000);
    const missing: KfsField[] = ['principal', 'interestRate', 'apr', 'tenure', 'processingFee', 'hasRepaymentSchedule'];
    for (const field of missing) {
      expect(result[field].value).toBeNull();
      expect(result[field].sourceSnippet).toBeNull();
      expect(result[field].confidence).toBeNull();
    }
  });

  it('keeps duplicate labels with the same value but nulls conflicting duplicates', () => {
    const same = parseKfsText('Loan Amount: ₹1,00,000. EMI: ₹5,000. Loan Amount: ₹1,00,000.');
    expect(same.principal.value).toBe(100000);

    const different = parseKfsText('Loan Amount: ₹1,00,000. EMI: ₹5,000. Loan Amount: ₹2,00,000.');
    expect(different.principal.value).toBeNull();
    expect(different.principal.confidence).toBe('low');
    expect(different.principal.note).toMatch(/Multiple different values/);
    expect(different.principal.sourceSnippet).toBeTruthy();

    const duplicateApr = parseKfsText('APR: 10%. APR: 12%.');
    expect(duplicateApr.apr.value).toBeNull();
  });

  it('nulls ambiguous values inside one label window', () => {
    const result = parseKfsText('Loan Amount: ₹1,00,000 to ₹2,00,000');
    expect(result.principal.value).toBeNull();
    expect(result.principal.confidence).toBe('low');
  });

  it('detects an absent repayment schedule without guessing', () => {
    expect(parseKfsText('Repayment schedule: Not provided.').hasRepaymentSchedule.value).toBe(false);
    expect(parseKfsText('Repayment schedule: Attached.').hasRepaymentSchedule.value).toBe(true);
    const bare = parseKfsText('Repayment schedule.').hasRepaymentSchedule;
    expect(bare.value).toBeNull();
    expect(bare.confidence).toBe('low');
    expect(bare.sourceSnippet).toBeTruthy();
  });
});
