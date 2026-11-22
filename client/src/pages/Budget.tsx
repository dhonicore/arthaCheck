import { useCallback, useEffect, useState, type FormEvent } from 'react';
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

function Metric({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <article className={emphasis ? 'metric metric--emphasis' : 'metric'}>
      <h3 className="metric-label">{label}</h3>
      <p className="metric-value">{value}</p>
    </article>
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
  const [busy, setBusy] = useState<string | null>(null);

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

  async function run(key: string, action: () => Promise<void>): Promise<void> {
    setBusy(key);
    setActionError(null);
    setFieldErrors({});
    try {
      await action();
      await load();
    } catch (error) {
      setActionError(messageOf(error));
    } finally {
      setBusy(null);
    }
  }

  function onProfileSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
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
      return;
    }
    const profileId = budget?.id;
    void run('profile', async () => {
      if (profileId === undefined) await createBudget({ monthlyIncome, plannedSavings });
      else await updateBudget(profileId, { monthlyIncome, plannedSavings });
    });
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
      if (expenseId === null) await addExpense(profileId, input);
      else await updateExpense(expenseId, input);
      setExpenseForm(emptyExpenseForm);
      setEditingId(null);
    });
  }

  function startEdit(expense: StoredExpense): void {
    setEditingId(expense.id);
    setExpenseForm({
      category: EXPENSE_CATEGORIES.includes(expense.category as ExpenseCategory)
        ? (expense.category as ExpenseCategory)
        : 'other',
      amount: String(expense.amount),
      isExistingEmi: expense.isExistingEmi,
    });
    setFieldErrors({});
    setActionError(null);
  }

  function cancelEdit(): void {
    setEditingId(null);
    setExpenseForm(emptyExpenseForm);
    setFieldErrors({});
  }

  const totals = budget?.totals;
  const expenses = budget?.expenses ?? [];

  return (
    <main className="app-shell" aria-busy={loading || busy !== null}>
      <header className="masthead">
        <p className="eyebrow">ArthaCheck</p>
        <h1>Household budget</h1>
        <p className="lede">
          Enter a monthly view of income, savings, and essential spending. Every figure below is
          calculated by the API from what you save.
        </p>
      </header>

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

      {!loading && !loadError && (
        <>
          <section className="panel" aria-labelledby="summary-heading">
            <div className="panel-heading">
              <h2 id="summary-heading">This month</h2>
              {budget ? (
                <span className="pill">Saved budget · #{budget.id}</span>
              ) : (
                <span className="pill">No budget saved yet</span>
              )}
            </div>

            <div className="metrics">
              <Metric label="Monthly income" value={formatRupees(totals?.monthlyIncome ?? 0)} />
              <Metric label="Total expenses" value={formatRupees(totals?.essentialExpenses ?? 0)} />
              <Metric label="Existing EMIs" value={formatRupees(totals?.existingEmis ?? 0)} />
              <Metric label="Planned savings" value={formatRupees(totals?.plannedSavings ?? 0)} />
              <Metric
                label="Current surplus"
                value={formatRupees(budget?.currentSurplus ?? 0)}
                emphasis
              />
            </div>

            {!budget && (
              <p className="hint">Create a budget below to see your totals and surplus.</p>
            )}

            <div className="definitions">
              <details className="definition">
                <summary>What does current surplus mean?</summary>
                <p>
                  Money left from monthly income after essential expenses and planned savings are
                  set aside. A negative amount means the budget does not balance.
                </p>
              </details>
              <details className="definition">
                <summary>What does EMI burden mean?</summary>
                <p>
                  Existing EMIs plus any proposed loan EMI, as a share of monthly income. This
                  screen has no proposed EMI field yet, so only existing EMIs are shown above.
                </p>
              </details>
            </div>
          </section>

          {actionError && (
            <div className="notice notice--error" role="alert">
              <p>{actionError}</p>
            </div>
          )}

          <div className="columns">
            <section className="panel" aria-labelledby="budget-form-heading">
              <h2 id="budget-form-heading">Income and savings</h2>
              <form noValidate onSubmit={onProfileSubmit}>
                <div className="field">
                  <label htmlFor="monthly-income">Monthly income (₹)</label>
                  <input
                    id="monthly-income"
                    name="monthlyIncome"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={profileForm.monthlyIncome}
                    onChange={(event) =>
                      setProfileForm((form) => ({ ...form, monthlyIncome: event.target.value }))
                    }
                    aria-invalid={Boolean(fieldErrors.monthlyIncome)}
                    aria-describedby={fieldErrors.monthlyIncome ? 'income-error' : undefined}
                    disabled={busy !== null}
                  />
                  {fieldErrors.monthlyIncome && (
                    <p className="field-error" id="income-error">
                      {fieldErrors.monthlyIncome}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="planned-savings">Planned savings (₹)</label>
                  <input
                    id="planned-savings"
                    name="plannedSavings"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={profileForm.plannedSavings}
                    onChange={(event) =>
                      setProfileForm((form) => ({ ...form, plannedSavings: event.target.value }))
                    }
                    aria-invalid={Boolean(fieldErrors.plannedSavings)}
                    aria-describedby={fieldErrors.plannedSavings ? 'savings-error' : undefined}
                    disabled={busy !== null}
                  />
                  {fieldErrors.plannedSavings && (
                    <p className="field-error" id="savings-error">
                      {fieldErrors.plannedSavings}
                    </p>
                  )}
                </div>

                <button type="submit" className="button" disabled={busy !== null}>
                  {busy === 'profile'
                    ? 'Saving…'
                    : budget
                      ? 'Update budget'
                      : 'Create budget'}
                </button>
              </form>
            </section>

            <section className="panel" aria-labelledby="expenses-heading">
              <h2 id="expenses-heading">Expenses</h2>
              <form noValidate onSubmit={onExpenseSubmit}>
                <div className="field">
                  <label htmlFor="expense-category">Category</label>
                  <select
                    id="expense-category"
                    name="category"
                    value={expenseForm.category}
                    onChange={(event) =>
                      setExpenseForm((form) => ({
                        ...form,
                        category: event.target.value as ExpenseCategory,
                      }))
                    }
                    disabled={busy !== null}
                  >
                    {EXPENSE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {categoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="expense-amount">Amount (₹)</label>
                  <input
                    id="expense-amount"
                    name="amount"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={expenseForm.amount}
                    onChange={(event) =>
                      setExpenseForm((form) => ({ ...form, amount: event.target.value }))
                    }
                    aria-invalid={Boolean(fieldErrors.amount)}
                    aria-describedby={fieldErrors.amount ? 'amount-error' : undefined}
                    disabled={busy !== null || !budget}
                  />
                  {fieldErrors.amount && (
                    <p className="field-error" id="amount-error">
                      {fieldErrors.amount}
                    </p>
                  )}
                </div>

                <div className="field field--checkbox">
                  <input
                    id="expense-emi"
                    name="isExistingEmi"
                    type="checkbox"
                    checked={expenseForm.isExistingEmi}
                    onChange={(event) =>
                      setExpenseForm((form) => ({
                        ...form,
                        isExistingEmi: event.target.checked,
                      }))
                    }
                    disabled={busy !== null || !budget}
                  />
                  <label htmlFor="expense-emi">This is an existing EMI</label>
                </div>

                <div className="button-row">
                  <button
                    type="submit"
                    className="button"
                    disabled={busy !== null || !budget}
                  >
                    {editingId === null
                      ? busy === 'new-expense'
                        ? 'Adding…'
                        : 'Add expense'
                      : busy === `expense-${editingId}`
                        ? 'Saving…'
                        : 'Save changes'}
                  </button>
                  {editingId !== null && (
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={cancelEdit}
                      disabled={busy !== null}
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {!budget && <p className="hint">Create a budget before adding expenses.</p>}
              </form>

              <h3 className="list-heading">Saved expenses</h3>
              {expenses.length === 0 ? (
                <p className="hint">No expenses saved yet.</p>
              ) : (
                <ul className="expense-list">
                  {expenses.map((expense) => (
                    <li className="expense-row" key={expense.id}>
                      <div className="expense-info">
                        <span className="expense-name">{categoryLabel(expense.category)}</span>
                        {expense.isExistingEmi && <span className="badge">Existing EMI</span>}
                      </div>
                      <span className="expense-amount">{formatRupees(expense.amount)}</span>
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
                          onClick={() => void run(`delete-${expense.id}`, async () => {
                            await deleteExpense(expense.id);
                          })}
                          disabled={busy !== null}
                          aria-label={`Delete ${categoryLabel(expense.category)} expense`}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
