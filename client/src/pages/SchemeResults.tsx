import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  getCatalogue,
  getSchemeResults,
  type Catalogue,
  type SchemeResult,
} from '../lib/api';

type Props = { onNavigate: (tab: 'schemes') => void };

type ResultsData = {
  catalogueVersion: string;
  reviewDate: string;
  results: SchemeResult[];
};

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : 'Something went wrong';
}

export default function SchemeResults({ onNavigate }: Props) {
  const [data, setData] = useState<ResultsData | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAnswers, setNeedsAnswers] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    setNeedsAnswers(false);
    try {
      const [catalogue, results] = await Promise.all([getCatalogue(signal), getSchemeResults(signal)]);
      if (signal?.aborted) return;
      setNames(Object.fromEntries((catalogue as Catalogue).schemes.map((scheme) => [scheme.id, scheme.name.en])));
      setData(results);
    } catch (problem) {
      if (signal?.aborted) return;
      if (problem instanceof ApiError && problem.status === 404) setNeedsAnswers(true);
      else setError(messageOf(problem));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <main className="app-shell" aria-busy={loading}>
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>Scheme screening results</h1>
        <p className="lede">
          Preliminary pointers based only on the optional answers you saved. No result confirms a
          scheme, and no result is a decision by a lender or authority.
        </p>
      </header>

      <p className="notice notice--warning">
        Preliminary information only. Verify on the official portal before applying.
      </p>

      {loading && <p className="notice notice--loading" role="status">Loading results…</p>}
      {error && <div className="notice notice--error" role="alert">{error}</div>}

      {needsAnswers && (
        <section className="panel">
          <h2>Save your answers first</h2>
          <p className="hint">Screening results need the optional scheme questionnaire.</p>
          <button type="button" className="button" onClick={() => onNavigate('schemes')}>
            Go to scheme questions
          </button>
        </section>
      )}

      {data && (
        <>
          <p className="hint">
            Catalogue {data.catalogueVersion} · reviewed {data.reviewDate} · {data.results.length} schemes.
          </p>
          <div className="result-grid">
            {data.results.map((result) => (
              <article className={`result-card result-card--${result.tone}`} key={result.schemeId}>
                <div className="panel-heading">
                  <h2 className="result-title">{names[result.schemeId] ?? result.schemeId}</h2>
                  <span className={`badge badge--${result.tone}`}>{result.statusLabel}</span>
                </div>
                <p className="hint">Rules reviewed: {result.lastReviewed} · status: {result.verificationStatus}</p>

                {result.unverifiedNotice && (
                  <p className="notice notice--warning">{result.unverifiedNotice}</p>
                )}
                <p>{result.explanation}</p>

                <h3 className="result-subhead">Why?</h3>
                {result.why.length === 0 ? (
                  <p className="hint">No rule was evaluated because the rules are not verified.</p>
                ) : (
                  <ul className="reason-list">
                    {result.why.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}
                  </ul>
                )}

                {result.passed.length > 0 && (
                  <>
                    <h3 className="result-subhead">Passed rules</h3>
                    <ul className="reason-list">
                      {result.passed.map((rule, index) => <li key={`pass-${index}`}>{rule.reason}</li>)}
                    </ul>
                  </>
                )}
                {result.failed.length > 0 && (
                  <>
                    <h3 className="result-subhead">Rules that did not match</h3>
                    <ul className="reason-list">
                      {result.failed.map((rule, index) => <li key={`fail-${index}`}>{rule.reason}</li>)}
                    </ul>
                  </>
                )}

                <h3 className="result-subhead">Missing information</h3>
                {result.missingFacts.length === 0 ? (
                  <p className="hint">None for the rules that could be checked.</p>
                ) : (
                  <ul className="reason-list">{result.missingFacts.map((field) => <li key={field}>{field}</li>)}</ul>
                )}

                <h3 className="result-subhead">Official-only checks</h3>
                <ul className="reason-list">
                  {result.officialOnlyChecks.map((check, index) => <li key={`check-${index}`}>{check}</li>)}
                </ul>

                <p><a href={result.sourceUrl} target="_blank" rel="noreferrer">Open the official source</a></p>
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
