import { useCallback, useEffect, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  deleteDocument,
  getCandidates,
  KFS_FIELD_NAMES,
  KFS_STORAGE_KEY,
  saveCandidate,
  uploadDocument,
  type KfsField,
  type KfsValue,
  type ReviewCandidate,
  type UploadedDocument,
} from '../lib/api';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

type Draft = { value: string; unit: string };
type FieldKind = 'text' | 'money' | 'percent' | 'tenure' | 'boolean';

const KIND: Record<KfsField, FieldKind> = {
  lender: 'text',
  principal: 'money',
  interestRate: 'percent',
  apr: 'percent',
  tenure: 'tenure',
  emi: 'money',
  processingFee: 'money',
  hasRepaymentSchedule: 'boolean',
};

const LABELS: Record<KfsField, string> = {
  lender: 'Lender',
  principal: 'Principal (₹)',
  interestRate: 'Interest rate (% p.a.)',
  apr: 'APR (% p.a.)',
  tenure: 'Tenure',
  emi: 'EMI (₹)',
  processingFee: 'Processing fee (₹)',
  hasRepaymentSchedule: 'Repayment schedule present',
};

function draftFor(candidate: ReviewCandidate): Draft {
  const value =
    candidate.value === null
      ? ''
      : typeof candidate.value === 'boolean'
        ? String(candidate.value)
        : String(candidate.value);
  return { value, unit: candidate.unit ?? 'months' };
}

function payloadFor(field: KfsField, draft: Draft): { payload?: { value: KfsValue; unit?: string | null }; error?: string } {
  switch (KIND[field]) {
    case 'text':
      return draft.value.trim()
        ? { payload: { value: draft.value.trim() } }
        : { error: 'Enter a lender name' };
    case 'money':
      return /^\d+$/.test(draft.value.trim())
        ? { payload: { value: Number(draft.value.trim()) } }
        : { error: 'Enter a whole number of rupees, zero or more' };
    case 'percent': {
      const value = Number(draft.value);
      return draft.value.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 100
        ? { payload: { value } }
        : { error: 'Enter a percentage between 0 and 100' };
    }
    case 'tenure': {
      const value = Number(draft.value);
      return draft.value.trim() !== '' &&
        Number.isFinite(value) &&
        value > 0 &&
        ['months', 'years'].includes(draft.unit)
        ? { payload: { value, unit: draft.unit } }
        : { error: 'Enter a positive tenure in months or years' };
    }
    case 'boolean':
      return { payload: { value: draft.value === 'true' } };
  }
}

type FieldRowProps = {
  candidate: ReviewCandidate;
  draft: Draft;
  busy: boolean;
  error?: string;
  onChange: (field: KfsField, patch: Partial<Draft>) => void;
  onManual: (field: KfsField) => void;
  onSave: (field: KfsField) => void;
};

function FieldRow({ candidate, draft, busy, error, onChange, onManual, onSave }: FieldRowProps) {
  const field = candidate.field;
  const inputId = `kfs-${field}`;
  return (
    <li className="review-field">
      <div className="review-field-head">
        <label htmlFor={inputId} className="review-label">
          {LABELS[field]}
        </label>
        <div className="badge-row">
          <span className={`badge badge--${candidate.confidence ?? 'none'}`}>
            Confidence: {candidate.confidence ?? 'not extracted'}
          </span>
          <span className={`badge badge--${candidate.provenance === 'user_edited' ? 'edited' : 'plain'}`}>
            {candidate.provenance === 'user_edited'
              ? 'user_edited'
              : candidate.provenance === 'extracted'
                ? 'extracted'
                : 'not entered'}
          </span>
        </div>
      </div>

      <div className="review-controls">
        {KIND[field] === 'boolean' ? (
          <div className="field field--checkbox">
            <input
              id={inputId}
              type="checkbox"
              checked={draft.value === 'true'}
              onChange={(event) => onChange(field, { value: String(event.target.checked) })}
              disabled={busy}
            />
            <label htmlFor={inputId}>Yes — a schedule is present in the KFS</label>
          </div>
        ) : (
          <>
            <input
              id={inputId}
              type={KIND[field] === 'text' ? 'text' : 'number'}
              inputMode={KIND[field] === 'text' ? 'text' : 'decimal'}
              step={KIND[field] === 'money' ? '1' : 'any'}
              min={KIND[field] === 'money' || KIND[field] === 'percent' || KIND[field] === 'tenure' ? '0' : undefined}
              value={draft.value}
              onChange={(event) => onChange(field, { value: event.target.value })}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${inputId}-error` : undefined}
              disabled={busy}
            />
            {KIND[field] === 'tenure' && (
              <select
                aria-label="Tenure unit"
                value={draft.unit}
                onChange={(event) => onChange(field, { unit: event.target.value })}
                disabled={busy}
              >
                <option value="months">months</option>
                <option value="years">years</option>
              </select>
            )}
          </>
        )}
      </div>

      {error && (
        <p className="field-error" id={`${inputId}-error`}>
          {error}
        </p>
      )}

      <p className="source-line">
        <span className="source-label">Source snippet:</span>{' '}
        {candidate.sourceSnippet ? <code>{candidate.sourceSnippet}</code> : <em>none — entered manually</em>}
      </p>
      {candidate.note && <p className="hint">{candidate.note}</p>}

      <div className="button-row">
        <button type="button" className="button button--small" onClick={() => onSave(field)} disabled={busy}>
          {busy ? 'Saving…' : 'Confirm and save'}
        </button>
        <button
          type="button"
          className="button button--small button--secondary"
          onClick={() => onManual(field)}
          disabled={busy}
        >
          Enter manually
        </button>
      </div>
    </li>
  );
}

export default function KfsReview() {
  const [document, setDocument] = useState<UploadedDocument | null>(null);
  const [candidates, setCandidates] = useState<ReviewCandidate[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyField, setBusyField] = useState<KfsField | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<KfsField, string>>>({});
  const [dragging, setDragging] = useState(false);

  const messageOf = (problem: unknown) =>
    problem instanceof Error ? problem.message : 'Something went wrong';

  const loadCandidates = useCallback(async (id: number) => {
    const result = await getCandidates(id);
    setCandidates(result.candidates);
    setDrafts(Object.fromEntries(result.candidates.map((candidate) => [candidate.field, draftFor(candidate)])));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const stored = localStorage.getItem(KFS_STORAGE_KEY);
    if (!stored) {
      setLoading(false);
      return;
    }
    try {
      const saved = JSON.parse(stored) as UploadedDocument;
      setDocument(saved);
      loadCandidates(saved.id)
        .catch((problem: unknown) => {
          if (controller.signal.aborted) return;
          localStorage.removeItem(KFS_STORAGE_KEY);
          setDocument(null);
          setError(`Saved document could not be loaded: ${messageOf(problem)}`);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } catch {
      localStorage.removeItem(KFS_STORAGE_KEY);
      setLoading(false);
    }
    return () => controller.abort();
  }, [loadCandidates]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!/\.pdf$/i.test(file.name)) {
      setError('Choose a file ending in .pdf');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError('PDF must be 5 MB or smaller');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadDocument(file);
      setDocument(uploaded);
      localStorage.setItem(KFS_STORAGE_KEY, JSON.stringify(uploaded));
      await loadCandidates(uploaded.id);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setUploading(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    void handleFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  }

  function changeDraft(field: KfsField, patch: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [field]: { ...(current[field] ?? { value: '', unit: 'months' }), ...patch },
    }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function enterManually(field: KfsField) {
    changeDraft(field, { value: KIND[field] === 'boolean' ? 'false' : '', unit: 'months' });
  }

  async function save(field: KfsField) {
    if (!document) return;
    const draft = drafts[field] ?? { value: '', unit: 'months' };
    const result = payloadFor(field, draft);
    if (result.error || !result.payload) {
      setFieldErrors((current) => ({ ...current, [field]: result.error ?? 'Invalid value' }));
      return;
    }
    setBusyField(field);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    try {
      const saved = await saveCandidate(document.id, field, result.payload);
      setCandidates((current) => current.map((candidate) => (candidate.field === field ? saved : candidate)));
      setDrafts((current) => ({ ...current, [field]: draftFor(saved) }));
    } catch (problem) {
      setFieldErrors((current) => ({ ...current, [field]: messageOf(problem) }));
    } finally {
      setBusyField(null);
    }
  }

  async function removeDocument() {
    if (!document) return;
    setRemoving(true);
    try {
      await deleteDocument(document.id);
      localStorage.removeItem(KFS_STORAGE_KEY);
      setDocument(null);
      setCandidates([]);
      setDrafts({});
      setError(null);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <main className="app-shell" aria-busy={loading || uploading || removing || busyField !== null}>
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>KFS review</h1>
        <p className="lede">
          Upload a loan Key Facts Statement, check what was extracted, and correct or enter every
          value yourself. Nothing is confirmed automatically.
        </p>
      </header>

      <section className="panel" aria-labelledby="privacy-heading">
        <h2 id="privacy-heading">Privacy and accuracy</h2>
        <p className="notice notice--info">Use a demo or your own document; data stays on this device.</p>
        <p className="notice notice--warning">
          Extraction can be wrong. The original KFS remains authoritative — compare every value
          with the document before relying on it.
        </p>
      </section>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {loading && <p className="notice notice--loading" role="status">Loading your saved document…</p>}

      <section className="panel" aria-labelledby="upload-heading">
        <h2 id="upload-heading">Upload a PDF</h2>
        <div
          className={dragging ? 'dropzone dropzone--active' : 'dropzone'}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <label htmlFor="kfs-file">Choose a PDF (max 5 MB)</label>
          <input
            id="kfs-file"
            type="file"
            accept="application/pdf,.pdf"
            onChange={onFileChange}
            disabled={uploading}
          />
          <p className="hint">Or drag and drop one here. Text-based PDFs only; no OCR is used.</p>
          {uploading && <p role="status">Uploading and extracting…</p>}
        </div>
      </section>

      {document && (
        <>
          <section className="panel" aria-labelledby="document-heading">
            <div className="panel-heading">
              <h2 id="document-heading">Document</h2>
              <div className="button-row">
                <button
                  type="button"
                  className="button button--small button--danger"
                  onClick={() => void removeDocument()}
                  disabled={removing}
                >
                  {removing ? 'Removing…' : 'Remove document'}
                </button>
              </div>
            </div>
            <p><strong>{document.originalName}</strong></p>
            {!document.hasText && (
              <p className="notice notice--warning">{document.message}</p>
            )}
          </section>

          <section className="panel" aria-labelledby="fields-heading">
            <h2 id="fields-heading">Review and correct all eight fields</h2>
            <p className="hint">
              Each value keeps its source snippet and confidence until you save a correction; then
              its provenance becomes <code>user_edited</code>.
            </p>
            <ul className="review-list">
              {KFS_FIELD_NAMES.map((field) => {
                const candidate =
                  candidates.find((item) => item.field === field) ??
                  ({ field, value: null, unit: null, sourceSnippet: null, confidence: null, note: null, provenance: null } as ReviewCandidate);
                return (
                  <FieldRow
                    key={field}
                    candidate={candidate}
                    draft={drafts[field] ?? { value: '', unit: 'months' }}
                    busy={busyField === field}
                    error={fieldErrors[field]}
                    onChange={changeDraft}
                    onManual={enterManually}
                    onSave={(name) => void save(name)}
                  />
                );
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
