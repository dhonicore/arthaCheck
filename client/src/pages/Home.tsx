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
import { formatRupees } from '../lib/format';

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

  const loanTarget: HomeTab =
    loan && loan.kind === 'confirmed' ? 'impact' : 'kfs';

  const dataReady = budgetState === 'ready' && loan !== null && schemes !== null;

  const nextStep =
    !dataReady
      ? null
      : budgetState === 'ready' && !budget
      ? { title: 'Set up your household budget first', body: 'Income, expenses and savings take about two minutes. Every figure on this page comes from what you save.', cta: 'Plan my Budget', tab: 'budget' as HomeTab }
      : loan && loan.kind === 'none'
        ? { title: 'Review your loan document next', body: 'Upload the KFS text PDF. ArthaCheck extracts eight fields with source snippets for you to confirm.', cta: 'Understand my Loan', tab: 'kfs' as HomeTab }
        : loan && loan.kind === 'unconfirmed'
          ? { title: 'Confirm the EMI to see its impact', body: 'The extracted EMI is only a candidate until you explicitly save it. Then the impact is calculated from your number.', cta: 'Review loan fields', tab: 'kfs' as HomeTab }
          : schemes && schemes.kind === 'none'
            ? { title: 'Answer a few optional scheme questions', body: 'Only categorical answers, stored on this device. Nothing is submitted anywhere.', cta: 'Check Schemes', tab: 'schemes' as HomeTab }
            : { title: 'Everything is connected', body: 'Budget, confirmed EMI and scheme pointers stay in sync. Revisit any step to update the numbers.', cta: 'View EMI impact', tab: 'impact' as HomeTab };

  return (
    <main className="app-shell">
      <section className="hero" aria-labelledby="home-heading">
        <p className="eyebrow">ArthaCheck · Household money, made reviewable</p>
        <h1 id="home-heading">Know where your household stands before you borrow.</h1>
        <p className="lede">
          Budget, loan document and scheme pointers in one place. You confirm every number;
          nothing is decided for you.
        </p>
        <div className="hero-ctas">
          <button type="button" className="button" onClick={() => onNavigate('budget')}>
            Plan my Budget
          </button>
          <button type="button" className="button button--secondary" onClick={() => onNavigate(loanTarget)}>
            Understand my Loan
          </button>
        </div>
        <p className="hero-note">Local only · No account · All figures come from your saved data.</p>
      </section>

      {nextStep === null ? (
        <section className="next-step" aria-label="Suggested next step">
          <p>
            <strong>Getting your overview ready…</strong>
            Loading your saved budget, loan and scheme state.
          </p>
        </section>
      ) : (
        <section className="next-step" aria-label="Suggested next step">
          <p>
            <strong>{nextStep.title}</strong>
            {nextStep.body}
          </p>
          <button type="button" className="button button--secondary" onClick={() => onNavigate(nextStep.tab)}>
            {nextStep.cta}
          </button>
        </section>
      )}

      <div className="home-grid">
        <article className="panel home-card" aria-labelledby="home-budget-h">
          <h2 id="home-budget-h">Budget snapshot</h2>
          {budgetState === 'loading' && (
            <div role="status" aria-label="Loading budget">
              <p className="skeleton" />
              <p className="skeleton" />
            </div>
          )}
          {budgetState === 'error' && (
            <div className="notice notice--error" role="alert">
              <p>{budgetError ?? 'Could not load the budget.'}</p>
            </div>
          )}
          {budgetState === 'ready' && !budget && (
            <>
              <p className="hint">No budget saved yet. Set one up to unlock every number below.</p>
              <div className="home-card-actions">
                <button type="button" className="button" onClick={() => onNavigate('budget')}>
                  Plan my Budget
                </button>
              </div>
            </>
          )}
          {budgetState === 'ready' && budget && (
            <>
              <p className="metric-value">{formatRupees(budget.currentSurplus)}</p>
              <p className="hint">
                Current surplus · income {formatRupees(budget.monthlyIncome)} · expenses{' '}
                {formatRupees(budget.totals.essentialExpenses)} · existing EMIs{' '}
                {formatRupees(budget.totals.existingEmis)}
              </p>
              <div className="home-card-actions">
                <button type="button" className="button button--secondary" onClick={() => onNavigate('budget')}>
                  Open Budget
                </button>
              </div>
            </>
          )}
        </article>

        <article className="panel home-card" aria-labelledby="home-loan-h">
          <h2 id="home-loan-h">Loan snapshot</h2>
          {loan === null && !loanError && (
            <div role="status" aria-label="Loading loan document">
              <p className="skeleton" />
              <p className="skeleton" />
            </div>
          )}
          {loanError && (
            <div className="notice notice--error" role="alert">
              <p>{loanError}</p>
            </div>
          )}
          {loan?.kind === 'none' && (
            <>
              <p className="hint">No loan document uploaded. Start with the KFS text PDF.</p>
              <div className="home-card-actions">
                <button type="button" className="button" onClick={() => onNavigate('kfs')}>
                  Understand my Loan
                </button>
              </div>
            </>
          )}
          {loan?.kind === 'unconfirmed' && (
            <>
              <p className="hint">
                {loan.document.originalName} uploaded
                {loan.extractedEmi !== null ? ` · extracted EMI ${formatRupees(loan.extractedEmi)}` : ''}.
                Confirm the EMI to calculate its impact.
              </p>
              <div className="home-card-actions">
                <button type="button" className="button" onClick={() => onNavigate('kfs')}>
                  Review loan fields
                </button>
              </div>
            </>
          )}
          {loan?.kind === 'confirmed' && (
            <>
              <p className="metric-value">{formatRupees(loan.impact.surplusAfterLoan)}</p>
              <p className="hint">
                Surplus after {formatRupees(loan.impact.inputs.newEmi)} confirmed EMI · burden{' '}
                {loan.impact.emiBurden === null ? 'n/a' : `${loan.impact.emiBurden}%`}
              </p>
              <div className="home-card-actions">
                <button type="button" className="button button--secondary" onClick={() => onNavigate('impact')}>
                  View EMI impact
                </button>
              </div>
            </>
          )}
        </article>

        <article className="panel home-card" aria-labelledby="home-schemes-h">
          <h2 id="home-schemes-h">Scheme pointers</h2>
          {schemes === null && (
            <div role="status" aria-label="Loading schemes">
              <p className="skeleton" />
              <p className="skeleton" />
            </div>
          )}
          {schemes?.kind === 'none' && (
            <>
              <p className="hint">No scheme answers saved. A few optional questions unlock preliminary pointers.</p>
              <div className="home-card-actions">
                <button type="button" className="button button--secondary" onClick={() => onNavigate('schemes')}>
                  Check Schemes
                </button>
              </div>
            </>
          )}
          {schemes?.kind === 'profile' && (
            <>
              <p className="hint">
                {schemes.answers} answer{schemes.answers === 1 ? '' : 's'} saved on this device. View the
                preliminary results.
              </p>
              <div className="home-card-actions">
                <button type="button" className="button button--secondary" onClick={() => onNavigate('results')}>
                  View results
                </button>
              </div>
            </>
          )}
          {schemes?.kind === 'results' && (
            <>
              <p className="metric-value">
                {schemes.possible} possible · {schemes.needsInfo} need info
              </p>
              <p className="hint">
                {schemes.notMatched} not matched · {schemes.infoOnly} information only. Pointers, never
                decisions.
              </p>
              <div className="home-card-actions">
                <button type="button" className="button button--secondary" onClick={() => onNavigate('results')}>
                  View results
                </button>
              </div>
            </>
          )}
        </article>
      </div>

      <section className="panel" aria-labelledby="home-how-h">
        <h2 id="home-how-h">How ArthaCheck works</h2>
        <ol className="steps">
          <li>
            <strong>1 · Record the budget</strong>
            <p>Income, expenses and savings stay on this device. The surplus is calculated for you.</p>
          </li>
          <li>
            <strong>2 · Review the loan</strong>
            <p>Eight KFS fields arrive with source snippets. You correct and explicitly confirm the EMI.</p>
          </li>
          <li>
            <strong>3 · Read pointers, verify officially</strong>
            <p>Scheme cards show their reasons and official links. Verification happens on official portals.</p>
          </li>
        </ol>
      </section>
    </main>
  );
}
