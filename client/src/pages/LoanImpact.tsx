import { useCallback, useEffect, useState } from 'react';
import {
  getLoanImpact,
  KFS_STORAGE_KEY,
  type LoanImpact,
  type UploadedDocument,
} from '../lib/api';
import { formatRupees } from '../lib/format';

type Props = { onNavigate: (tab: 'budget' | 'kfs') => void };

const DEFINITIONS = [
  {
    term: 'EMI',
    text: 'The fixed periodic amount paid toward a loan; it includes principal and interest.',
  },
  {
    term: 'APR',
    text: 'A yearly cost measure that includes interest and applicable charges; compare it carefully with the KFS.',
  },
  {
    term: 'Tenure',
    text: 'How long the loan lasts, usually in months or years.',
  },
  {
    term: 'Processing fee',
    text: 'A charge for processing the loan, if stated by the lender.',
  },
  {
    term: 'Surplus',
    text: 'Money remaining after the planned income, expenses, savings, and loan payments.',
  },
];

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : 'Something went wrong';
}

export default function LoanImpact({ onNavigate }: Props) {
  const [document, setDocument] = useState<UploadedDocument | null>(null);
  const [impact, setImpact] = useState<LoanImpact | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (documentId: number, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const result = await getLoanImpact(documentId, signal);
      if (!signal?.aborted) setImpact(result);
    } catch (problem) {
      if (!signal?.aborted) {
        setImpact(null);
        setError(messageOf(problem));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(KFS_STORAGE_KEY);
    if (!stored) {
      setLoading(false);
      return;
    }
    try {
      const saved = JSON.parse(stored) as UploadedDocument;
      setDocument(saved);
      const controller = new AbortController();
      void load(saved.id, controller.signal);
      return () => controller.abort();
    } catch {
      setLoading(false);
    }
  }, [load]);

  return (
    <main className="app-shell" aria-busy={loading}>
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>EMI impact</h1>
        <p className="lede">
          A cash-flow view of one <strong>user-confirmed</strong> KFS EMI against your saved
          household budget. Every number below comes from the saved inputs.
        </p>
      </header>

      {!document && (
        <section className="panel">
          <h2>No KFS document selected</h2>
          <p className="hint">
            Upload a KFS and confirm its EMI in review before viewing the impact on your budget.
          </p>
          <button type="button" className="button" onClick={() => onNavigate('kfs')}>
            Go to KFS review
          </button>
        </section>
      )}

      {document && (
        <>
          <section className="panel" aria-labelledby="selected-heading">
            <div className="panel-heading">
              <h2 id="selected-heading">Selected document</h2>
              <div className="button-row">
                <button type="button" className="button button--small button--secondary" onClick={() => void load(document.id)}>
                  Refresh
                </button>
                <button type="button" className="button button--small button--secondary" onClick={() => onNavigate('kfs')}>
                  KFS review
                </button>
                <button type="button" className="button button--small button--secondary" onClick={() => onNavigate('budget')}>
                  Budget
                </button>
              </div>
            </div>
            <p><strong>{document.originalName}</strong></p>
            <p className="hint">Only an EMI you explicitly saved in KFS review is used here.</p>
          </section>

          {loading && <p className="notice notice--loading" role="status">Calculating impact…</p>}

          {error && (
            <div className="notice notice--error" role="alert">
              <p>{error}</p>
              <p className="hint">
                {error.toLowerCase().includes('budget')
                  ? 'Save a household budget first.'
                  : 'Confirm an EMI in KFS review first.'}
              </p>
            </div>
          )}

          {impact && (
            <>
              <section className="panel" aria-labelledby="impact-heading">
                <h2 id="impact-heading">Monthly cash flow</h2>
                <div className="metrics">
                  <article className="metric">
                    <h3 className="metric-label">Current surplus</h3>
                    <p className="metric-value">{formatRupees(impact.currentSurplus)}</p>
                  </article>
                  <article className="metric">
                    <h3 className="metric-label">Proposed new EMI</h3>
                    <p className="metric-value">{formatRupees(impact.inputs.newEmi)}</p>
                  </article>
                  <article className="metric metric--emphasis">
                    <h3 className="metric-label">Surplus after loan</h3>
                    <p className="metric-value">{formatRupees(impact.surplusAfterLoan)}</p>
                  </article>
                  <article className="metric">
                    <h3 className="metric-label">Total EMI burden</h3>
                    <p className="metric-value">
                      {impact.emiBurden === null ? 'not available' : `${impact.emiBurden}%`}
                    </p>
                    {impact.emiBurden === null && (
                      <p className="hint">Percentage is undefined when monthly income is zero.</p>
                    )}
                  </article>
                </div>

                {impact.signal.kind === 'deficit' ? (
                  <p className="notice notice--warning" role="status">
                    Your planned monthly budget is short by {formatRupees(impact.signal.shortfall)}.
                  </p>
                ) : (
                  <p className="notice notice--info" role="status">
                    This only reflects the numbers entered; it is not approval or advice. A positive
                    surplus does not prove affordability.
                  </p>
                )}
              </section>

              <section className="panel" aria-labelledby="inputs-heading">
                <h2 id="inputs-heading">Show your work</h2>
                <table className="impact-table">
                  <tbody>
                    <tr><th scope="row">Monthly income</th><td>{formatRupees(impact.inputs.monthlyIncome)}</td></tr>
                    <tr><th scope="row">Essential expenses (existing EMIs included once)</th><td>{formatRupees(impact.inputs.essentialExpenses)}</td></tr>
                    <tr><th scope="row">Existing EMIs (part of expenses above)</th><td>{formatRupees(impact.inputs.existingEmis)}</td></tr>
                    <tr><th scope="row">Planned savings</th><td>{formatRupees(impact.inputs.plannedSavings)}</td></tr>
                    <tr><th scope="row">Confirmed new EMI</th><td>{formatRupees(impact.inputs.newEmi)}</td></tr>
                  </tbody>
                </table>
                <ul className="formula-list">
                  <li><code>Current surplus = {impact.formulas.currentSurplus}</code></li>
                  <li><code>Surplus after loan = {impact.formulas.surplusAfterLoan}</code></li>
                  <li><code>Total EMI burden = {impact.formulas.emiBurden}</code></li>
                </ul>
              </section>
            </>
          )}

          <section className="panel" aria-labelledby="definitions-heading">
            <h2 id="definitions-heading">Definitions</h2>
            <div className="definitions">
              {DEFINITIONS.map((item) => (
                <details className="definition" key={item.term}>
                  <summary>{item.term}</summary>
                  <p>{item.text}</p>
                </details>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
