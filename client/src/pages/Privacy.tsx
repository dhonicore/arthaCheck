import { useState } from 'react';
import { deleteLocalData, type DeletionSummary } from '../lib/api';

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : 'Something went wrong';
}

export default function Privacy() {
  const [summary, setSummary] = useState<DeletionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function removeData() {
    const confirmed = window.confirm(
      'Delete all locally stored ArthaCheck data? This removes your budget, expenses, uploaded KFS files and records, and saved scheme answers. It cannot be undone.',
    );
    if (!confirmed) return;

    setDeleting(true);
    setError(null);
    setSummary(null);
    try {
      const result = await deleteLocalData();
      setSummary(result);
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('arthacheck:')) localStorage.removeItem(key);
      }
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>Privacy and limitations</h1>
        <p className="lede">
          ArthaCheck runs on this device. There is no account, no cloud upload, and no data sharing.
        </p>
      </header>

      <section className="panel" aria-labelledby="stored-heading">
        <h2 id="stored-heading">What is stored locally</h2>
        <ul className="reason-list">
          <li>Household budget: monthly income, planned savings, and categorized expenses (SQLite on this device).</li>
          <li>KFS: the uploaded PDF file in a local uploads folder, its file name, and extracted candidate values with source snippets and confidence.</li>
          <li>Scheme questionnaire: only the optional categorical answers you chose to save. No exact income or identity data.</li>
          <li>Your browser keeps one small pointer to the last KFS document so it can be reopened after refresh.</li>
        </ul>
        <p className="notice notice--info">
          We never ask for Aadhaar, PAN, bank account numbers, exact balances, or documents. Nothing is
          submitted to a lender, scheme authority, or external service.
        </p>
      </section>

      <section className="panel" aria-labelledby="limits-heading">
        <h2 id="limits-heading">Limitations</h2>
        <ul className="reason-list">
          <li>Only text-based PDFs are supported; there is no OCR.</li>
          <li>Extraction can be wrong. The original KFS stays authoritative, and every candidate must be reviewed and explicitly confirmed.</li>
          <li>Scheme rules are not verified against official sources. Results are preliminary pointers, not eligibility decisions.</li>
          <li>No application or complaint is submitted anywhere.</li>
        </ul>
      </section>

      <section className="panel" aria-labelledby="delete-heading">
        <h2 id="delete-heading">Delete my local data</h2>
        <p className="hint">
          Removes the budget, expenses, uploaded KFS files and records, extracted fields, and saved
          scheme answers from this device.
        </p>
        <button type="button" className="button button--danger" onClick={() => void removeData()} disabled={deleting}>
          {deleting ? 'Deleting…' : 'Delete my local data'}
        </button>
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        {summary && (
          <div className="notice notice--ok" role="status">
            <p>Local data deleted.</p>
            <p className="hint">
              Profiles {summary.profiles} · expenses {summary.expenses} · KFS documents{' '}
              {summary.loanDocuments} · extracted fields {summary.loanFields} · scheme profiles{' '}
              {summary.schemeProfiles} · files removed {summary.filesRemoved}
              {summary.fileFailures.length > 0 ? ` · files not removed: ${summary.fileFailures.join(', ')}` : ''}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
