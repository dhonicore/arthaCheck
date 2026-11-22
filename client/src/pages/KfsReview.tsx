import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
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
import {
  clearConfirmedFields,
  loadConfirmedFields,
  provenanceLabel,
  provenanceView,
  resolveSaveKind,
  saveConfirmedFields,
} from '../lib/reviewSafety';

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

const PRIORITY_FIELDS: KfsField[] = ['principal', 'interestRate', 'apr', 'emi'];

type FieldRowProps = {
  candidate: ReviewCandidate;
  draft: Draft;
  busy: boolean;
  error?: string;
  confirmed: boolean;
  onChange: (field: KfsField, patch: Partial<Draft>) => void;
  onManual: (field: KfsField) => void;
  onSave: (field: KfsField) => void;
};

function FieldRow({ candidate, draft, busy, error, confirmed, onChange, onManual, onSave }: FieldRowProps) {
  const field = candidate.field;
  const inputId = `kfs-${field}`;
  const view = provenanceView(candidate.provenance, confirmed);
  const badgeClass =
    view === 'confirmed'
      ? 'badge badge--confirmed'
      : view === 'edited'
        ? 'badge badge--edited'
        : view === 'from-document'
          ? 'badge badge--warning'
          : 'badge badge--none';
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
          <span className={badgeClass}>{provenanceLabel(view)}</span>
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
        <span className="source-label">Original document text:</span>{' '}
        {candidate.sourceSnippet ? (
          <code>{candidate.sourceSnippet}</code>
        ) : (
          <em>No text was extracted for this field — enter it yourself.</em>
        )}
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
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removedNote, setRemovedNote] = useState<string | null>(null);
  const [confirmedFields, setConfirmedFields] = useState<KfsField[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<KfsField, string>>>({});
  const [dragging, setDragging] = useState(false);
  const saveGuardRef = useRef(false);
  const uploadGuardRef = useRef(false);
  const removeGuardRef = useRef(false);

  const messageOf = (problem: unknown) =>
    problem instanceof Error ? problem.message : 'Something went wrong';

  const loadCandidates = useCallback(async (id: number) => {
    const result = await getCandidates(id);
    setCandidates(result.candidates);
    setDrafts(Object.fromEntries(result.candidates.map((candidate) => [candidate.field, draftFor(candidate)])));
    // Keep only confirmations that still apply to user-saved fields.
    const stored = loadConfirmedFields(localStorage, id);
    const savedFields = new Set(
      result.candidates.filter((c) => c.provenance === 'user_edited').map((c) => c.field),
    );
    const applicable = stored.filter((field) => savedFields.has(field));
    setConfirmedFields(applicable);
    saveConfirmedFields(localStorage, id, applicable);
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
    if (!file || uploadGuardRef.current || uploading) return;
    setError(null);
    setRemovedNote(null);
    setConfirmRemove(false);
    if (!/\.pdf$/i.test(file.name)) {
      setError('Choose a file ending in .pdf');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError('PDF must be 5 MB or smaller');
      return;
    }
    uploadGuardRef.current = true;
    setUploading(true);
    try {
      const uploaded = await uploadDocument(file);
      setDocument(uploaded);
      localStorage.setItem(KFS_STORAGE_KEY, JSON.stringify(uploaded));
      await loadCandidates(uploaded.id);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      uploadGuardRef.current = false;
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
    if (!document || saveGuardRef.current || busyField !== null) return;
    const draft = drafts[field] ?? { value: '', unit: 'months' };
    const result = payloadFor(field, draft);
    if (result.error || !result.payload) {
      setFieldErrors((current) => ({ ...current, [field]: result.error ?? 'Invalid value' }));
      return;
    }
    // Compare against the loaded candidate to distinguish an explicit
    // confirmation (value matches the document) from an edit. Backend
    // semantics are unchanged: every save stores provenance user_edited.
    const loaded = candidates.find((candidate) => candidate.field === field);
    const kind = resolveSaveKind({
      candidateValue: loaded?.value ?? null,
      candidateUnit: loaded?.unit ?? null,
      draftValue: draft.value,
      draftUnit: draft.unit,
    });
    saveGuardRef.current = true;
    setBusyField(field);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    try {
      const saved = await saveCandidate(document.id, field, result.payload);
      setCandidates((current) => current.map((candidate) => (candidate.field === field ? saved : candidate)));
      setDrafts((current) => ({ ...current, [field]: draftFor(saved) }));
      setConfirmedFields((current) => {
        const next =
          kind === 'confirmed'
            ? [...new Set([...current, field])]
            : current.filter((name) => name !== field);
        saveConfirmedFields(localStorage, document.id, next);
        return next;
      });
    } catch (problem) {
      setFieldErrors((current) => ({ ...current, [field]: messageOf(problem) }));
    } finally {
      saveGuardRef.current = false;
      setBusyField(null);
    }
  }

  async function removeDocument() {
    if (!document || removeGuardRef.current || removing) return;
    removeGuardRef.current = true;
    setRemoving(true);
    try {
      await deleteDocument(document.id);
      // Document deletion is permanent (file + record are removed server-side),
      // so no undo is offered here — unlike expense deletion, which is restorable.
      clearConfirmedFields(localStorage, document.id);
      localStorage.removeItem(KFS_STORAGE_KEY);
      setRemovedNote(`Removed ${document.originalName}. The file and all saved field values are gone.`);
      setDocument(null);
      setCandidates([]);
      setDrafts({});
      setConfirmedFields([]);
      setConfirmRemove(false);
      setError(null);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      removeGuardRef.current = false;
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

      {removedNote && (
        <div className="notice notice--ok" role="status">
          <p>{removedNote}</p>
        </div>
      )}

      {document && (
        <>
          <section className="panel" aria-labelledby="document-heading">
            <div className="panel-heading">
              <h2 id="document-heading">Document</h2>
            </div>
            <p><strong>{document.originalName}</strong></p>
            {!document.hasText && (
              <p className="notice notice--warning">{document.message}</p>
            )}
            {!confirmRemove ? (
              <div className="button-row">
                <button
                  type="button"
                  className="button button--small button--danger"
                  onClick={() => {
                    setConfirmRemove(true);
                    setRemovedNote(null);
                  }}
                  disabled={removing}
                >
                  Remove document
                </button>
              </div>
            ) : (
              <div className="confirm-bar" role="alertdialog" aria-label="Confirm document removal">
                <p>
                  Remove <strong>{document.originalName}</strong> and all saved field values?
                  The uploaded file is deleted permanently. <strong>This cannot be undone.</strong>
                </p>
                <div className="button-row">
                  <button
                    type="button"
                    className="button button--small button--secondary"
                    onClick={() => setConfirmRemove(false)}
                    disabled={removing}
                    autoFocus
                  >
                    Keep document
                  </button>
                  <button
                    type="button"
                    className="button button--small button--danger"
                    onClick={() => void removeDocument()}
                    disabled={removing}
                  >
                    {removing ? 'Removing…' : 'Yes, remove document'}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="panel" aria-labelledby="fields-heading">
            <h2 id="fields-heading">Key figures to verify first</h2>
            <p className="hint">
              Principal, interest rate, APR and EMI decide what the loan costs. Each shows the
              exact text it came from — check it against your KFS before confirming.
            </p>
            <ul className="review-list">
              {PRIORITY_FIELDS.map((field) => (
                <FieldRow
                  key={field}
                  candidate={
                    candidates.find((item) => item.field === field) ??
                    ({ field, value: null, unit: null, sourceSnippet: null, confidence: null, note: null, provenance: null } as ReviewCandidate)
                  }
                  draft={drafts[field] ?? { value: '', unit: 'months' }}
                  busy={busyField === field}
                  error={fieldErrors[field]}
                  confirmed={confirmedFields.includes(field)}
                  onChange={changeDraft}
                  onManual={enterManually}
                  onSave={(name) => void save(name)}
                />
              ))}
            </ul>
          </section>

          <section className="panel" aria-labelledby="other-fields-heading">
            <h2 id="other-fields-heading">Other fields</h2>
            <p className="hint">
              Badges tell you where each value stands: “From your document” still needs checking,
              “Confirmed” means you saved it unchanged, “Edited by you” means you changed or typed it.
            </p>
            <ul className="review-list">
              {KFS_FIELD_NAMES.filter((field) => !PRIORITY_FIELDS.includes(field)).map((field) => {
                return (
                  <FieldRow
                    key={field}
                    candidate={
                      candidates.find((item) => item.field === field) ??
                      ({ field, value: null, unit: null, sourceSnippet: null, confidence: null, note: null, provenance: null } as ReviewCandidate)
                    }
                    draft={drafts[field] ?? { value: '', unit: 'months' }}
                    busy={busyField === field}
                    error={fieldErrors[field]}
                    confirmed={confirmedFields.includes(field)}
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
