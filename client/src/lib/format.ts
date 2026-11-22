const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Display-only formatting. All numbers come from the API's calculations. */
export function formatRupees(value: number): string {
  return rupeeFormatter.format(value);
}

const CATEGORY_LABELS: Record<string, string> = {
  rent: 'Rent',
  food: 'Food',
  utilities: 'Utilities',
  transport: 'Transport',
  medicines: 'Medicines',
  education: 'Education',
  existing_emi: 'Existing EMI',
  other: 'Other',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}
