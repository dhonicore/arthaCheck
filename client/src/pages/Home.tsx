import { useEffect, useState } from 'react';
import {
  ApiError,
  getBudget,
  getCandidates,
  getLoanImpact,
  getSchemeProfile,
  getSchemeResults,
  KFS_STORAGE_KEY,
  type BudgetView,
  type LoanImpact,
  type UploadedDocument,
} from '../lib/api';
import { categoryLabel, formatRupees } from '../lib/format';
import { AllocationBar, CategoryBars, type CategorySlice } from '../components/money';

export type HomeTab = 'budget' | 'kfs' | 'impact' | 'schemes' | 'results' | 'privacy';

type LoanState =
  | { kind: 'none' }
  | { kind: 'unconfirmed'; document: UploadedDocument; extractedEmi: number | null }
  | { kind: 'confirmed'; document: UploadedDocument; impact: LoanImpact };

type SchemeState =
  | { kind: 'none' }
  | { kind: 'profile'; answers: number }
  | {
      kind: 'results';
      possible: number;
      needsInfo: number;
      notMatched: number;
      infoOnly: number;
    };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong';
}

function readStoredDocument(): UploadedDocument | null {
  try {
    const raw = localStorage.getItem(KFS_STORAGE_KEY);
    if (!raw) return null;
    const doc = JSON.parse(raw) as UploadedDocument;
    return typeof doc.id === 'number' ? doc : null;
  } catch {
    return null;
  }
}

function slicesFor(budget: BudgetView): CategorySlice[] {
  const byCategory = new Map<string, { amount: number; isEmi: boolean }>();
  for (const expense of budget.expenses) {
    const existing = byCategory.get(expense.category) ?? { amount: 0, isEmi: false };
    existing.amount += expense.amount;
    existing.isEmi = existing.isEmi || expense.isExistingEmi;
    byCategory.set(expense.category, existing);
  }
  const income = budget.monthlyIncome > 0 ? budget.monthlyIncome : 1;
  return [...byCategory.entries()]
    .map(([category, entry]) => ({
      category,
      label: categoryLabel(category),
      amount: entry.amount,
      isEmi: entry.isEmi,
      share: Math.round((entry.amount / income) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export default function Home({ onNavigate }: { onNavigate: (tab: HomeTab) => void }) {
  const [budget, setBudget] = useState<BudgetView | null>(null);
  const [budgetState, setBudgetState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  const [loan, setLoan] = useState<LoanState | null>(null);
  const [loanError, setLoanError] = useState<string | null>(null);

  const [schemes, setSchemes] = useState<SchemeState | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;

    async function loadBudget() {
      try {
        const view = await getBudget(controller.signal);
        if (!alive) return;
        setBudget(view);
        setBudgetState('ready');
      } catch (error) {
        if (!alive || controller.signal.aborted) return;
        setBudgetError(messageOf(error));
        setBudgetState('error');
      }
    }

    async function loadLoan() {
      const doc = readStoredDocument();
      if (!doc) {
        if (alive) setLoan({ kind: 'none' });
        return;
      }
      try {
        const { candidates } = await getCandidates(doc.id, controller.signal);
        if (!alive) return;
        const emi = candidates.find((c) => c.field === 'emi') ?? null;
        if (emi && emi.value !== null && emi.provenance === 'user_edited' && typeof emi.value === 'number') {
          try {
            const impact = await getLoanImpact(doc.id, controller.signal);
            if (!alive) return;
            setLoan({ kind: 'confirmed', document: doc, impact });
          } catch {
            if (!alive) return;
            setLoan({ kind: 'unconfirmed', document: doc, extractedEmi: typeof emi.value === 'number' ? emi.value : null });
          }
        } else {
          setLoan({
            kind: 'unconfirmed',
            document: doc,
            extractedEmi: emi && typeof emi.value === 'number' ? emi.value : null,
          });
        }
      } catch (error) {
        if (!alive || controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 404) {
          localStorage.removeItem(KFS_STORAGE_KEY);
          setLoan({ kind: 'none' });
          return;
        }
        setLoanError(messageOf(error));
        setLoan({ kind: 'none' });
      }
    }

    async function loadSchemes() {
      try {
        const profile = await getSchemeProfile(controller.signal);
        if (!alive) return;
        if (!profile) {
          setSchemes({ kind: 'none' });
          return;
        }
        try {
          const { results } = await getSchemeResults(controller.signal);
          if (!alive) return;
          setSchemes({
            kind: 'results',
            possible: results.filter((r) => r.status === 'possible_match').length,
            needsInfo: results.filter((r) => r.status === 'needs_information').length,
            notMatched: results.filter((r) => r.status === 'not_matched').length,
            infoOnly: results.filter((r) => r.status === 'information_only').length,
          });
        } catch {
          if (!alive) return;
          setSchemes({ kind: 'profile', answers: Object.keys(profile.answers).length });
        }
      } catch {
        if (!alive) return;
        setSchemes({ kind: 'none' });
      }
    }

    void loadBudget();
    void loadLoan();
    void loadSchemes();
    return () => {
      alive = false;
      controller.abort();
    };
  }, []);

  const dataReady = budgetState === 'ready' && loan !== null && schemes !== null;
  const loanTarget: HomeTab = loan && loan.kind === 'confirmed' ? 'impact' : 'kfs';

  const nextActions: Array<{ title: string; body: string; cta: string; tab: HomeTab }> = [];
  if (dataReady && !budget) {
    nextActions.push({
      title: 'Set up the household budget',
      body: 'Income, expenses and savings take about two minutes.',
      cta: 'Plan my Budget',
      tab: 'budget',
    });
  }
  if (dataReady && loan && loan.kind === 'none') {
    nextActions.push({
      title: 'Review the loan document',
      body: 'Upload the KFS text PDF; eight fields arrive with source snippets.',
      cta: 'Understand my Loan',
      tab: 'kfs',
    });
  }
  if (dataReady && loan && loan.kind === 'unconfirmed') {
    nextActions.push({
      title: 'Confirm the EMI to unlock the impact',
      body: 'The extracted EMI stays a candidate until you explicitly save it.',
      cta: 'Review loan fields',
      tab: 'kfs',
    });
  }
  if (dataReady && schemes && schemes.kind === 'none') {
    nextActions.push({
      title: 'Answer a few optional scheme questions',
      body: 'Categorical answers only, stored on this device.',
      cta: 'Check Schemes',
      tab: 'schemes',
    });
  }
  if (nextActions.length === 0 && dataReady) {
    nextActions.push({
      title: 'Everything is connected',
      body: 'Revisit any step; budget, confirmed EMI and scheme pointers stay in sync.',
      cta: 'View EMI impact',
      tab: 'impact',
    });
  }

  return (
    <main className="app-shell">
      <header className="masthead">
        <p className="eyebrow">ArthaCheck · Household money, made reviewable</p>
        <h1>Know where your household stands before you borrow.</h1>
        <p className="lede">
          Budget, loan document and scheme pointers in one place. You confirm every number;
          nothing is decided for you.
        </p>
        <div className="hero-ctas" style={{ marginTop: 'var(--s-4)' }}>
          <button type="button" className="button" onClick={() => onNavigate('budget')}>
            Plan my Budget
          </button>
          <button type="button" className="button button--secondary" onClick={() => onNavigate(loanTarget)}>
            Understand my Loan
          </button>
        </div>
        <p className="hero-note">Local only · No account · All figures come from your saved data.</p>
      </header>

      {budgetState === 'loading' && (
        <div role="status" aria-label="Loading overview">
          <p className="skeleton" />
          <p className="skeleton" />
        </div>
      )}

      {budgetState === 'error' && (
        <div className="notice notice--error" role="alert">
          <p>Could not load the budget: {budgetError}</p>
        </div>
      )}

      {dataReady && budget && (
        <div className="command-grid">
          <section className="surplus-band" aria-labelledby="surplus-h">
            <p className="eyebrow">Current surplus</p>
            <p className="metric-value" id="surplus-h">{formatRupees(budget.currentSurplus)}</p>
            <ul className="surplus-meta">
              <li>
                Income <strong>{formatRupees(budget.monthlyIncome)}</strong>
              </li>
              <li>
                Expenses <strong>{formatRupees(budget.totals.essentialExpenses)}</strong>
              </li>
              <li>
                Savings <strong>{formatRupees(budget.totals.plannedSavings)}</strong>
              </li>
              <li>
                Existing EMIs <strong>{formatRupees(budget.totals.existingEmis)}</strong>
              </li>
            </ul>
            <AllocationBar
              income={budget.monthlyIncome}
              essentials={budget.totals.essentialExpenses}
              existingEmis={budget.totals.existingEmis}
              savings={budget.totals.plannedSavings}
              surplus={budget.currentSurplus}
            />
            <div className="home-card-actions" style={{ marginTop: 'var(--s-4)' }}>
              <button type="button" className="button button--secondary" onClick={() => onNavigate('budget')}>
                Open Budget
              </button>
            </div>
          </section>

          <div className="side-stack">
            <section className="mini-panel" aria-labelledby="loan-h">
              <h2 id="loan-h">Loan status</h2>
              {loanError && (
                <div className="notice notice--error" role="alert">
                  <p>{loanError}</p>
                </div>
              )}
              {loan?.kind === 'none' && (
                <>
                  <p>No loan document uploaded yet.</p>
                  <button type="button" className="button" onClick={() => onNavigate('kfs')}>
                    Understand my Loan
                  </button>
                </>
              )}
              {loan?.kind === 'unconfirmed' && (
                <>
                  <p>
                    {loan.document.originalName} uploaded
                    {loan.extractedEmi !== null ? ` · candidate EMI ${formatRupees(loan.extractedEmi)}` : ''}.
                    Confirm the EMI to calculate its impact.
                  </p>
                  <button type="button" className="button" onClick={() => onNavigate('kfs')}>
                    Review loan fields
                  </button>
                </>
              )}
              {loan?.kind === 'confirmed' && (
                <>
                  <p className="mini-figure">{formatRupees(loan.impact.surplusAfterLoan)}</p>
                  <p>
                    Surplus after {formatRupees(loan.impact.inputs.newEmi)} confirmed EMI · burden{' '}
                    {loan.impact.emiBurden === null ? 'n/a' : `${loan.impact.emiBurden}%`}
                  </p>
                  <button type="button" className="button button--secondary" onClick={() => onNavigate('impact')}>
                    View EMI impact
                  </button>
                </>
              )}
            </section>

            <section className="mini-panel" aria-labelledby="schemes-h">
              <h2 id="schemes-h">Scheme pointers</h2>
              {schemes?.kind === 'none' && (
                <>
                  <p>No scheme answers saved. A few optional questions unlock preliminary pointers.</p>
                  <button type="button" className="button button--secondary" onClick={() => onNavigate('schemes')}>
                    Check Schemes
                  </button>
                </>
              )}
              {schemes?.kind === 'profile' && (
                <>
                  <p>
                    {schemes.answers} answer{schemes.answers === 1 ? '' : 's'} saved on this device.
                  </p>
                  <button type="button" className="button button--secondary" onClick={() => onNavigate('results')}>
                    View results
                  </button>
                </>
              )}
              {schemes?.kind === 'results' && (
                <>
                  <p className="mini-figure">
                    {schemes.possible} possible · {schemes.needsInfo} need info
                  </p>
                  <p>
                    {schemes.notMatched} not matched · {schemes.infoOnly} information only. Pointers,
                    never decisions.
                  </p>
                  <button type="button" className="button button--secondary" onClick={() => onNavigate('results')}>
                    View results
                  </button>
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {dataReady && !budget && (
        <section className="panel" aria-labelledby="empty-budget-h">
          <h2 id="empty-budget-h">Start with your budget</h2>
          <p className="hint">
            Set up income, expenses and savings to unlock the surplus, the allocation view and the
            category breakdown below.
          </p>
          <div className="button-row">
            <button type="button" className="button" onClick={() => onNavigate('budget')}>
              Plan my Budget
            </button>
          </div>
        </section>
      )}

      {dataReady && budget && (
        <section className="panel" aria-labelledby="cashflow-h">
          <div className="panel-heading">
            <h2 id="cashflow-h">Where the income goes</h2>
            <span className="pill">{budget.expenses.length} expense{budget.expenses.length === 1 ? '' : 's'}</span>
          </div>
          <CategoryBars slices={slicesFor(budget)} />
          <div className="definitions">
            <details className="definition">
              <summary>How is this read?</summary>
              <p>
                Bars scale each category against income. Existing EMIs are part of total expenses and
                counted once. Every figure comes from the saved budget via the API.
              </p>
            </details>
          </div>
        </section>
      )}

      {dataReady && (
        <section className="panel" aria-labelledby="next-h">
          <div className="panel-heading">
            <h2 id="next-h">Next actions</h2>
          </div>
          <ul className="action-list">
            {nextActions.map((action) => (
              <li key={action.title}>
                <button type="button" onClick={() => onNavigate(action.tab)}>
                  <span>
                    <strong style={{ display: 'block' }}>{action.title}</strong>
                    <span className="hint" style={{ margin: 0 }}>{action.body}</span>
                  </span>
                  <span className="arrow" aria-hidden="true">→</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
