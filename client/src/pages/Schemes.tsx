import { useCallback, useEffect, useState } from 'react';
import {
  getCatalogue,
  getSchemeProfile,
  saveSchemeProfile,
  type Catalogue,
} from '../lib/api';

const STEP_SIZE = 6;

function labelFor(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    reachable: 'Link opened',
    link_broken_404: 'Link broken (404)',
    certificate_error: 'Link blocked by certificate error',
    dns_error: 'Link did not resolve',
  };
  return labels[status] ?? status;
}

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : 'Something went wrong';
}

export default function Schemes() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [loadedCatalogue, savedProfile] = await Promise.all([
        getCatalogue(signal),
        getSchemeProfile(signal),
      ]);
      setCatalogue(loadedCatalogue);
      setAnswers(savedProfile?.answers ?? {});
    } catch (problem) {
      if (!signal?.aborted) setError(messageOf(problem));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const profile = await saveSchemeProfile(answers);
      setAnswers(profile.answers);
      setSaved(true);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setSaving(false);
    }
  }

  const fields = catalogue ? Object.entries(catalogue.profileFields) : [];
  const stepCount = Math.max(1, Math.ceil(fields.length / STEP_SIZE));
  const visibleFields = fields.slice(step * STEP_SIZE, (step + 1) * STEP_SIZE);

  return (
    <main className="app-shell" aria-busy={loading || saving}>
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>Scheme screening questions</h1>
        <p className="lede">
          A short, optional questionnaire. Answers are used only to prompt official checks — there is
          no matching, ranking, or eligibility decision here.
        </p>
      </header>

      <section className="panel" aria-labelledby="scheme-privacy-heading">
        <h2 id="scheme-privacy-heading">Privacy</h2>
        <p className="notice notice--info">
          Answers are saved locally on this device. Every question is optional; choose “Not sure” or
          leave it blank.
        </p>
        <p className="notice notice--warning">
          We never ask for Aadhaar, PAN, bank account numbers, exact income, or documents. Nothing is
          submitted to a scheme authority.
        </p>
      </section>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {loading && <p className="notice notice--loading" role="status">Loading the catalogue…</p>}

      {catalogue && (
        <>
          <section className="panel" aria-labelledby="questionnaire-heading">
            <div className="panel-heading">
              <h2 id="questionnaire-heading">Your answers</h2>
              <span className="pill">Step {step + 1} of {stepCount}</span>
            </div>
            <p className="hint">Each answer explains why it is asked. Skip anything you prefer not to share.</p>

            <div className="field-grid">
              {visibleFields.map(([key, field]) => (
                <div className="field" key={key}>
                  <label htmlFor={`scheme-${key}`}>{field.label} <span className="optional">(optional)</span></label>
                  <p className="hint" id={`scheme-${key}-why`}>{field.why}</p>
                  {field.type === 'select' ? (
                    <select
                      id={`scheme-${key}`}
                      value={answers[key] ?? ''}
                      aria-describedby={`scheme-${key}-why`}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [key]: event.target.value }))
                      }
                    >
                      <option value="">Not sure / skip</option>
                      {field.options?.map((option) => (
                        <option key={option} value={option}>{labelFor(option)}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`scheme-${key}`}
                      type="text"
                      value={answers[key] ?? ''}
                      aria-describedby={`scheme-${key}-why`}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [key]: event.target.value }))
                      }
                      placeholder="Not sure / skip"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="button-row">
              {step > 0 && (
                <button type="button" className="button button--secondary" onClick={() => setStep(step - 1)}>
                  Back
                </button>
              )}
              {step < stepCount - 1 ? (
                <button type="button" className="button" onClick={() => setStep(step + 1)}>
                  Next
                </button>
              ) : (
                <button type="button" className="button" onClick={() => void save()} disabled={saving}>
                  {saving ? 'Saving…' : 'Save answers'}
                </button>
              )}
            </div>
            {saved && <p className="notice notice--ok" role="status">Answers saved on this device.</p>}
          </section>

          <section className="panel" aria-labelledby="catalogue-heading">
            <h2 id="catalogue-heading">Catalogue</h2>
            <p className="hint">
              Version {catalogue.catalogueVersion} · reviewed {catalogue.reviewDate} · {catalogue.schemes.length} records.
            </p>
            <p className="notice notice--warning">{catalogue.caveat}</p>
            <p className="notice notice--info">{catalogue.verificationNote}</p>
            <ul className="scheme-list">
              {catalogue.schemes.map((scheme) => (
                <li className="scheme-item" key={scheme.id}>
                  <details>
                    <summary>
                      {scheme.name.en}
                      <span className="badge badge--none">rules unverified</span>
                    </summary>
                    <p className="hint">Source check: {statusLabel(scheme.sourceStatus)} on {scheme.lastReviewed}</p>
                    <p><a href={scheme.sourceUrl} target="_blank" rel="noreferrer">Official source</a></p>
                    <p className="hint">Official-only checks: {scheme.officialOnlyChecks.join('; ')}</p>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
