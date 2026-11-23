import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  addExpense,
  createBudget,
  deleteExpense,
  EXPENSE_CATEGORIES,
  getBudget,
  updateBudget,
  updateExpense,
  type BudgetView,
  type ExpenseCategory,
  type StoredExpense,
} from '../lib/api';
import { categoryLabel, formatRupees } from '../lib/format';
import { annotateLargestShare, shareOf, type FlowSlice } from '../lib/flow';
import { IncomeFlow } from '../components/money';
import {
  UNDO_WINDOW_MS,
  buildExpenseSnapshot,
  snapshotLabel,
  type ExpenseSnapshot,
} from '../lib/reviewSafety';

type ProfileForm = { monthlyIncome: string; plannedSavings: string };
type ExpenseForm = { category: ExpenseCategory; amount: string; isExistingEmi: boolean };
type FieldErrors = Record<string, string | undefined>;

const emptyProfileForm: ProfileForm = { monthlyIncome: '', plannedSavings: '' };
const emptyExpenseForm: ExpenseForm = {
  category: 'rent',
  amount: '',
  isExistingEmi: false,
};

function parseRupees(raw: string, label: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') throw new Error(`${label} is required`);
  if (!/^\d+$/.test(trimmed)) throw new Error(`${label} must be a whole number of rupees`);
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) throw new Error(`${label} is too large`);
  return value;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong';
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p className="field-error" id={id}>
      {message}
    </p>
  );
}

/** Inline "?" hint toggle used for contextual definitions. */
function HintToggle({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="hint-toggle">
      <button
        type="button"
        className="hint-toggle-button"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        ?
      </button>
      {open && <span className="hint-toggle-note">{children}</span>}
    </span>
  );
}

type ProfileFieldsProps = {
  idPrefix: string;
  form: ProfileForm;
  setForm: React.Dispatch<React.SetStateAction<ProfileForm>>;
  errors: FieldErrors;
  disabled: boolean;
  incomeLabel: string;
  savingsLabel: string;
  incomeRef?: React.RefObject<HTMLInputElement | null>;
};

function ProfileFields({ idPrefix, form, setForm, errors, disabled, incomeLabel, savingsLabel, incomeRef }: ProfileFieldsProps) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-income`}>{incomeLabel}</label>
        <input
          id={`${idPrefix}-income`}
          name="monthlyIncome"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          ref={incomeRef}
          value={form.monthlyIncome}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, monthlyIncome: event.target.value }))
          }
          aria-invalid={Boolean(errors.monthlyIncome)}
          aria-describedby={errors.monthlyIncome ? `${idPrefix}-income-error` : undefined}
          disabled={disabled}
        />
        <FieldError id={`${idPrefix}-income-error`} message={errors.monthlyIncome} />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-savings`}>{savingsLabel}</label>
        <input
          id={`${idPrefix}-savings`}
          name="plannedSavings"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={form.plannedSavings}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, plannedSavings: event.target.value }))
          }
          aria-invalid={Boolean(errors.plannedSavings)}
          aria-describedby={errors.plannedSavings ? `${idPrefix}-savings-error` : undefined}
          disabled={disabled}
        />
        <FieldError id={`${idPrefix}-savings-error`} message={errors.plannedSavings} />
      </div>
    </>
  );
}

type ExpenseFieldsProps = {
  idPrefix: string;
  form: ExpenseForm;
  setForm: React.Dispatch<React.SetStateAction<ExpenseForm>>;
  amountError?: string;
  disabled: boolean;
  amountRef?: React.RefObject<HTMLInputElement | null>;
};

function ExpenseFields({ idPrefix, form, setForm, amountError, disabled, amountRef }: ExpenseFieldsProps) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-category`}>Category</label>
        <select
          id={`${idPrefix}-category`}
          name="category"
          value={form.category}
          onChange={(event) =>
            setForm((prev) => ({
              ...prev,
              category: event.target.value as ExpenseCategory,
            }))
          }
          disabled={disabled}
        >
          {EXPENSE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-amount`}>Amount (₹)</label>
        <input
          id={`${idPrefix}-amount`}
          name="amount"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          ref={amountRef}
          value={form.amount}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, amount: event.target.value }))
          }
          aria-invalid={Boolean(amountError)}
          aria-describedby={amountError ? `${idPrefix}-amount-error` : undefined}
          disabled={disabled}
        />
        <FieldError id={`${idPrefix}-amount-error`} message={amountError} />
      </div>

      <div className="field field--checkbox">
        <input
          id={`${idPrefix}-emi`}
          name="isExistingEmi"
          type="checkbox"
          checked={form.isExistingEmi}
          onChange={(event) =>
            setForm((prev) => ({
              ...prev,
              isExistingEmi: event.target.checked,
            }))
          }
          disabled={disabled}
        />
        <label htmlFor={`${idPrefix}-emi`}>This is an existing EMI</label>
      </div>
    </>
  );
}

export default function Budget() {
  const [budget, setBudget] = useState<BudgetView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState<ProfileForm>(emptyProfileForm);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(emptyExpenseForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StoredExpense | null>(null);
  const [toast, setToast] = useState<{
    key: number;
    message: string;
    undo: ExpenseSnapshot | null;
  } | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [setupStep, setSetupStep] = useState<1 | 2>(1);
  const [setupActive, setSetupActive] = useState(false);
  const [selectedStream, setSelectedStream] = useState<string | null>(null);
  const submittingRef = useRef<string | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);
  const incomeRef = useRef<HTMLInputElement | null>(null);

  // Clear any pending undo countdown on unmount so no timer outlives the page.
  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    };
  }, []);

  const composerVisible = composerOpen || editingId !== null;
  const inSetup = !budget || setupActive;

  // Focus the first amount field whenever the editor appears.
  useEffect(() => {
    if (composerVisible && !loading) {
      amountRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composerOpen, editingId]);

  // Focus the income field when its editor is revealed; Esc closes it.
  useEffect(() => {
    if (incomeOpen && !loading) {
      incomeRef.current?.focus();
    }
  }, [incomeOpen, loading]);

  function onIncomeKeyDown(event: React.KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    setIncomeOpen(false);
  }

  // Focus the first amount field when the guided setup reaches step 2.
  const setupExpenseVisible = inSetup && setupStep === 2 && !loading && !loadError;
  useEffect(() => {
    if (setupExpenseVisible) {
      amountRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupExpenseVisible]);

  function clearToast() {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setToast(null);
  }

  function showToast(message: string, undo: ExpenseSnapshot | null) {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setToast({ key: Date.now(), message, undo });
    if (undo !== null) {
      undoTimerRef.current = window.setTimeout(() => {
        undoTimerRef.current = null;
        setToast(null);
      }, UNDO_WINDOW_MS);
    }
  }

  const load = useCallback(async (signal?: AbortSignal): Promise<BudgetView | null> => {
    const view = await getBudget(signal);
    setBudget(view);
    setProfileForm(
      view
        ? {
            monthlyIncome: String(view.monthlyIncome),
            plannedSavings: String(view.plannedSavings),
          }
        : emptyProfileForm,
    );
    return view;
  }, []);

  // First run with no saved budget enters the guided setup; it stays active
  // until the user finishes it, so Back always has somewhere to go.
  const noBudget = budget === null;
  useEffect(() => {
    if (!loading && !loadError && noBudget) setSetupActive(true);
  }, [loading, loadError, noBudget]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    load(controller.signal)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(messageOf(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function run(
    key: string,
    action: () => Promise<{ note: string | null; undo?: ExpenseSnapshot | null }>,
  ): Promise<boolean> {
    // Ref guard: React state updates are async, so a rapid double-click could
    // otherwise fire the same submission twice before buttons disable.
    if (submittingRef.current !== null) return false;
    submittingRef.current = key;
    setBusy(key);
    setActionError(null);
    setFieldErrors({});
    setAnnouncement(null);
    setConfirmDelete(null);
    // A new action abandons any pending undo (single-slot policy, stated in the UI).
    clearToast();
    try {
      const result = await action();
      await load();
      if (result.note) {
        setAnnouncement(result.note);
        showToast(result.note, result.undo ?? null);
      }
      return true;
    } catch (error) {
      setActionError(messageOf(error));
      return false;
    } finally {
      submittingRef.current = null;
      setBusy(null);
    }
  }

  async function undoDelete(snapshot: ExpenseSnapshot): Promise<void> {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setToast(null);
    await run('undo-delete', async () => {
      await addExpense(snapshot.profileId, {
        category: snapshot.category,
        amount: snapshot.amount,
        isExistingEmi: snapshot.isExistingEmi,
      });
      return { note: `Restored ${snapshotLabel(snapshot)}.`, undo: null };
    });
  }

  function askDelete(expense: StoredExpense): void {
    setConfirmDelete(expense);
    setActionError(null);
  }

  function cancelDelete(): void {
    setConfirmDelete(null);
  }

  async function confirmDeleteExpense(expense: StoredExpense): Promise<void> {
    if (!budget) return;
    const snapshot = buildExpenseSnapshot({
      profileId: budget.id,
      category: expense.category,
      amount: expense.amount,
      isExistingEmi: expense.isExistingEmi,
    });
    const label = `${categoryLabel(expense.category)} ${formatRupees(expense.amount)}`;
    setConfirmDelete(null);
    await run(`delete-${expense.id}`, async () => {
      await deleteExpense(expense.id);
      if (editingId === expense.id) {
        setEditingId(null);
        setExpenseForm(emptyExpenseForm);
      }
      return { note: `${label} deleted.`, undo: snapshot };
    });
  }

  function parseProfileForm(): { monthlyIncome: number; plannedSavings: number } | null {
    const errors: FieldErrors = {};
    let monthlyIncome = 0;
    let plannedSavings = 0;
    try {
      monthlyIncome = parseRupees(profileForm.monthlyIncome, 'Monthly income');
    } catch (error) {
      errors.monthlyIncome = messageOf(error);
    }
    try {
      plannedSavings = parseRupees(profileForm.plannedSavings, 'Planned savings');
    } catch (error) {
      errors.plannedSavings = messageOf(error);
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return null;
    }
    return { monthlyIncome, plannedSavings };
  }

  async function submitProfile(isSetupStep: boolean): Promise<void> {
    const parsed = parseProfileForm();
    if (!parsed) return;
    const profileId = budget?.id;
    const isNew = profileId === undefined;
    const ok = await run('profile', async () => {
      if (isNew) await createBudget(parsed);
      else await updateBudget(profileId, parsed);
      return { note: isNew ? 'Budget created.' : 'Income and savings updated.' };
    });
    if (ok) {
      setIncomeOpen(false);
      if (isSetupStep) setSetupStep(2);
    }
  }

  function onProfileSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void submitProfile(false);
  }

  function onExpenseSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!budget) return;
    let amount = 0;
    try {
      amount = parseRupees(expenseForm.amount, 'Amount');
    } catch (error) {
      setFieldErrors({ amount: messageOf(error) });
      return;
    }
    const input = {
      category: expenseForm.category,
      amount,
      isExistingEmi: expenseForm.isExistingEmi,
    };
    const profileId = budget.id;
    const expenseId = editingId;
    void run(expenseId === null ? 'new-expense' : `expense-${expenseId}`, async () => {
      if (expenseId === null) {
        await addExpense(profileId, input);
      } else {
        await updateExpense(expenseId, input);
      }
      const label = `${categoryLabel(input.category)} ${formatRupees(input.amount)}`;
      setExpenseForm(emptyExpenseForm);
      setEditingId(null);
      setComposerOpen(false);
      return expenseId === null ? { note: `${label} added.` } : { note: `${label} saved.` };
    });
  }

  function startEdit(expense: StoredExpense): void {
    setEditingId(expense.id);
    setComposerOpen(true);
    setExpenseForm({
      category: EXPENSE_CATEGORIES.includes(expense.category as ExpenseCategory)
        ? (expense.category as ExpenseCategory)
        : 'other',
      amount: String(expense.amount),
      isExistingEmi: expense.isExistingEmi,
    });
    setFieldErrors({});
    setActionError(null);
    setAnnouncement(null);
    setConfirmDelete(null);
  }

  function cancelEdit(): void {
    setEditingId(null);
    setExpenseForm(emptyExpenseForm);
    setFieldErrors({});
    setComposerOpen(false);
  }

  function closeComposer(): void {
    setEditingId(null);
    setExpenseForm(emptyExpenseForm);
    setFieldErrors({});
    setComposerOpen(false);
  }

  function onComposerKeyDown(event: React.KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    if (editingId !== null) cancelEdit();
    else if (composerOpen) closeComposer();
  }

  const totals = budget?.totals;
  const expenses = budget?.expenses ?? [];
  const income = totals?.monthlyIncome ?? 0;
  const essentialsOnly = Math.max(0, (totals?.essentialExpenses ?? 0) - (totals?.existingEmis ?? 0));
  const emiTotal = Math.max(0, totals?.existingEmis ?? 0);
  const savingsTotal = Math.max(0, totals?.plannedSavings ?? 0);
  const savingsRate = shareOf(savingsTotal, income);
  const emiShare = shareOf(emiTotal, income);

  type Insight = { key: string; color: string; text: string };
  const insights: Insight[] = [];
  if (budget && income > 0) {
    insights.push({
      key: 'savings',
      color: '#0e6b5f',
      text: `${formatRupees(savingsTotal)} set aside · ${savingsRate}% of income.`,
    });
    if (emiTotal > 0) {
      insights.push({
        key: 'emis',
        color: '#175cd3',
        text: `${formatRupees(emiTotal)} in existing EMIs · ${emiShare}% of income, counted inside essentials.`,
      });
    } else {
      insights.push({
        key: 'essentials',
        color: '#24344d',
        text: `${formatRupees(essentialsOnly)} in essentials · no existing EMIs tracked.`,
      });
    }
  }

  const slices: FlowSlice[] = expenses.map((expense, index) => ({
    key: `${expense.category}-${expense.id}-${index}`,
    label: categoryLabel(expense.category),
    amount: expense.amount,
  }));
  const annotation = budget ? annotateLargestShare(slices, income) : null;

  const selectedReadout = (() => {
    if (!budget || !selectedStream || income <= 0) return null;
    const essentials = Math.max(0, (totals?.essentialExpenses ?? 0) - (totals?.existingEmis ?? 0));
    const emis = Math.max(0, totals?.existingEmis ?? 0);
    const savings = Math.max(0, totals?.plannedSavings ?? 0);
    const lookup: Record<string, { label: string; amount: number }> = {
      essentials: { label: 'Essentials', amount: essentials },
      emis: { label: 'Existing EMIs', amount: emis },
      savings: { label: 'Savings', amount: savings },
      surplus: budget.currentSurplus >= 0
        ? { label: 'Surplus', amount: budget.currentSurplus }
        : { label: 'Shortfall', amount: -budget.currentSurplus },
      deficit: { label: 'Shortfall', amount: -budget.currentSurplus },
    };
    const entry = lookup[selectedStream];
    if (!entry) return null;
    // Match the band's base: income in surplus, commitments in deficit.
    const isDeficit = budget.currentSurplus < 0;
    const baseAmount = isDeficit ? Math.max(0, (totals?.essentialExpenses ?? 0) + (totals?.plannedSavings ?? 0)) : income;
    const baseLabel = isDeficit ? 'commitments' : 'income';
    return `${entry.label} · ${formatRupees(entry.amount)} · ${shareOf(entry.amount, baseAmount)}% of ${baseLabel}.`;
  })();

  return (
    <main className="app-shell budget-flow" aria-busy={loading || busy !== null}>
      <div className="sr-live" aria-live="polite" role="status">
        {announcement}
      </div>

      {toast && (
        <div className="notice notice--ok toast" role="status" aria-live="polite" key={toast.key}>
          <p>{toast.message}</p>
          <div className="button-row">
            {toast.undo && (
              <button
                type="button"
                className="button button--small"
                onClick={() => void undoDelete(toast.undo as ExpenseSnapshot)}
                disabled={busy !== null}
              >
                Undo within 8 seconds
              </button>
            )}
            <button
              type="button"
              className="button button--small button--secondary"
              onClick={clearToast}
              disabled={busy !== null}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {loading && (
        <p className="notice notice--loading" role="status">
          Loading your budget…
        </p>
      )}

      {loadError && (
        <div className="notice notice--error" role="alert">
          <p>Could not load the budget: {loadError}</p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              setLoadError(null);
              setLoading(true);
              void load()
                .catch((error: unknown) => setLoadError(messageOf(error)))
                .finally(() => setLoading(false));
            }}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && inSetup && (
        <section aria-labelledby="setup-heading">
          <p className="flow-step" role="status">
            Step {setupStep} of 2 — {setupStep === 1 ? 'income first' : 'then spending'}
          </p>
          <h1 id="setup-heading" className="statement">
            {setupStep === 1 ? (
              <>Start with what comes in each month.</>
            ) : (
              <>Now add what goes out.</>
            )}
          </h1>
          <p className="lede">
            {setupStep === 1
              ? 'Your income and the amount you want to set aside. Everything else is calculated from these two numbers.'
              : 'Add your first expenses. You can change everything later — nothing here is final.'}
          </p>

          {setupStep === 1 ? (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submitProfile(true);
              }}
              className="setup-form"
            >
              <ProfileFields
                idPrefix="setup"
                form={profileForm}
                setForm={setProfileForm}
                errors={fieldErrors}
                disabled={busy !== null}
                incomeLabel="Monthly income (₹)"
                savingsLabel="Planned savings (₹)"
              />
              <div className="button-row">
                <button type="submit" className="button" disabled={busy !== null}>
                  {busy === 'profile' ? 'Saving…' : 'Save and continue'}
                </button>
              </div>
            </form>
          ) : (
            <div className="setup-step-two">
              <form noValidate onSubmit={onExpenseSubmit} aria-label="Add your first expense" onKeyDown={onComposerKeyDown}>
                <ExpenseFields
                  idPrefix="setup"
                  form={expenseForm}
                  setForm={setExpenseForm}
                  amountError={fieldErrors.amount}
                  disabled={busy !== null || !budget}
                  amountRef={amountRef}
                />
                <div className="button-row">
                  <button type="submit" className="button" disabled={busy !== null || !budget}>
                    {busy === 'new-expense' ? 'Adding…' : 'Add expense'}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setSetupStep(1)}
                    disabled={busy !== null}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setSetupActive(false)}
                    disabled={busy !== null || !budget}
                  >
                    Done — show my budget
                  </button>
                </div>
                {!budget && <p className="hint">Save your income first to unlock expenses.</p>}
              </form>
            </div>
          )}

          {actionError && (
            <div className="notice notice--error" role="alert">
              <p>{actionError}</p>
            </div>
          )}
        </section>
      )}

      {!loading && !loadError && budget && !inSetup && (
        <>
          <div className="budget-hero">
            <div className="budget-hero-main">
              <h1 className={`statement${budget.currentSurplus < 0 ? ' is-deficit' : ''}`}>
                {budget.currentSurplus >= 0 ? (
                  <>
                    {formatRupees(budget.currentSurplus)}{' '}
                    <span>stays with the household this&nbsp;month.</span>
                  </>
                ) : (
                  <>
                    {formatRupees(budget.currentSurplus)}{' '}
                    <span>short this month — the budget doesn&rsquo;t&nbsp;balance.</span>
                  </>
                )}{' '}
                <HintToggle label="What counts as surplus?">
                  What&rsquo;s left after essential expenses and planned savings are set aside. A
                  negative amount means the budget doesn&rsquo;t balance.
                </HintToggle>
              </h1>
            </div>
            <dl className="budget-facts">
              <div className="budget-fact">
                <dt>Monthly income</dt>
                <dd>{formatRupees(totals?.monthlyIncome ?? 0)}</dd>
              </div>
              <div className="budget-fact">
                <dt>Set aside</dt>
                <dd>
                  {formatRupees(savingsTotal)} · {savingsRate}%
                </dd>
              </div>
              <div className="budget-fact">
                <dt>Tracked spending</dt>
                <dd>
                  {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'} ·{' '}
                  {formatRupees(totals?.essentialExpenses ?? 0)}
                </dd>
              </div>
              <div className="budget-fact budget-fact--action">
                <dt>Income &amp; savings</dt>
                <dd>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setIncomeOpen((open) => !open)}
                    aria-expanded={incomeOpen}
                  >
                    {incomeOpen ? 'Hide editor' : 'Edit'}
                  </button>
                </dd>
              </div>
            </dl>
          </div>

          {incomeOpen && (
            <section className="income-editor" aria-label="Edit income and savings" onKeyDown={onIncomeKeyDown}>
              <form noValidate onSubmit={onProfileSubmit}>
                <ProfileFields
                  idPrefix="income"
                  form={profileForm}
                  setForm={setProfileForm}
                  errors={fieldErrors}
                  disabled={busy !== null}
                  incomeLabel="Monthly income (₹)"
                  savingsLabel="Planned savings (₹)"
                  incomeRef={incomeRef}
                />
                <div className="button-row">
                  <button type="submit" className="button" disabled={busy !== null}>
                    {busy === 'profile' ? 'Saving…' : 'Update budget'}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setIncomeOpen(false)}
                    disabled={busy !== null}
                  >
                    Done
                  </button>
                </div>
              </form>
            </section>
          )}

          <IncomeFlow
            income={totals?.monthlyIncome ?? 0}
            essentials={totals?.essentialExpenses ?? 0}
            existingEmis={totals?.existingEmis ?? 0}
            savings={totals?.plannedSavings ?? 0}
            surplus={budget.currentSurplus}
            selected={selectedStream}
            onSelect={setSelectedStream}
          />
          <p className="flow-readout" role="status">
            {selectedReadout ?? annotation ?? 'Add your income to see the flow.'}{' '}
            <HintToggle label="What counts as an existing EMI?">
              EMIs you already pay, counted once inside your essentials — not on top of them.
            </HintToggle>
          </p>

          {insights.length > 0 && (
            <ul className="insights" aria-label="Budget insights">
              {insights.map((insight) => (
                <li key={insight.key}>
                  <i style={{ background: insight.color }} aria-hidden="true" />
                  {insight.text}
                </li>
              ))}
            </ul>
          )}

          {actionError && (
            <div className="notice notice--error" role="alert">
              <p>{actionError}</p>
            </div>
          )}

          <section aria-labelledby="spending-heading" className="spending">
            <div className="spending-head">
              <h2 id="spending-heading">Spending</h2>
              <span className="pill">
                {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {expenses.length === 0 ? (
              <div className="empty-state">
                <p>
                  <strong>No expenses yet</strong>
                  Add rent, food or an existing EMI below. Each entry immediately reshapes the
                  flow above.
                </p>
              </div>
            ) : (
              <ul className="spending-list">
                {expenses.map((expense) => {
                  const share = income > 0 ? Math.round((expense.amount / income) * 100) : 0;
                  const isEditing = editingId === expense.id;
                  const streamKey = expense.isExistingEmi ? 'emis' : 'essentials';
                  const highlighted = selectedStream !== null && selectedStream !== streamKey;
                  return (
                    <li
                      className={`spending-row${isEditing ? ' is-editing' : ''}${highlighted ? ' is-dimmed' : ''}`}
                      key={expense.id}
                    >
                      <div className="spending-info">
                        <span className="spending-name">{categoryLabel(expense.category)}</span>
                        {expense.isExistingEmi && <span className="badge">Existing EMI</span>}
                      </div>
                      <span className="spending-amount">{formatRupees(expense.amount)}</span>
                      <p className="spending-share">
                        {share}% of income
                        {isEditing ? ' · editing now' : ''}
                      </p>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--small"
                          onClick={() => startEdit(expense)}
                          disabled={busy !== null}
                          aria-label={`Edit ${categoryLabel(expense.category)} expense`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="button button--small button--danger"
                          onClick={() => askDelete(expense)}
                          disabled={busy !== null}
                          aria-label={`Delete ${categoryLabel(expense.category)} expense`}
                          aria-expanded={confirmDelete?.id === expense.id}
                        >
                          Delete
                        </button>
                      </div>
                      {confirmDelete?.id === expense.id && (
                        <div className="confirm-bar" role="alertdialog" aria-label={`Confirm deleting ${categoryLabel(expense.category)}`}>
                          <p>
                            Delete {categoryLabel(expense.category)}{' '}
                            {formatRupees(expense.amount)}? This removes it from your budget.
                          </p>
                          <div className="button-row">
                            <button
                              type="button"
                              className="button button--small button--secondary"
                              onClick={cancelDelete}
                              disabled={busy !== null}
                              autoFocus
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              className="button button--small button--danger"
                              onClick={() => void confirmDeleteExpense(expense)}
                              disabled={busy !== null}
                            >
                              {busy === `delete-${expense.id}` ? 'Deleting…' : 'Yes, delete'}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="composer">
              {!composerOpen && editingId === null ? (
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setActionError(null);
                  }}
                  disabled={busy !== null}
                >
                  Add expense
                </button>
              ) : (
                <form
                  noValidate
                  onSubmit={onExpenseSubmit}
                  aria-label={editingId === null ? 'Add expense' : 'Edit expense'}
                  onKeyDown={onComposerKeyDown}
                >
                  <ExpenseFields
                    idPrefix="expense"
                    form={expenseForm}
                    setForm={setExpenseForm}
                    amountError={fieldErrors.amount}
                    disabled={busy !== null}
                    amountRef={amountRef}
                  />
                  <div className="button-row">
                    <button type="submit" className="button" disabled={busy !== null}>
                      {editingId === null
                        ? busy === 'new-expense'
                          ? 'Adding…'
                          : 'Add expense'
                        : busy === `expense-${editingId}`
                          ? 'Saving…'
                          : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={editingId === null ? closeComposer : cancelEdit}
                      disabled={busy !== null}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
