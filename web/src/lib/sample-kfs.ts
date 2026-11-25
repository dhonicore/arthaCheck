export const SAMPLE_KFS_LINES = [
  "SAMPLE KFS - FICTIONAL",
  "Validity: This offer is valid for 2 working days from the date of issue.",
  "Rate type: Floating. Rate of interest: 14% p.a.",
  "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenor: 24 months.",
  "Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount.",
  "Penal interest of 2% p.a. will be added to the outstanding amount on default.",
  "Foreclosure charge of 2% of outstanding principal applies during a 12-month lock-in period.",
  "The loan cannot be cancelled after disbursement.",
  "Additional administrative charges may be levied at the lender's discretion.",
] as const;

export const SAMPLE_KFS_TEXT = SAMPLE_KFS_LINES.join("\n");

export const SAMPLE_KFS_PRINCIPAL = 100_000;
export const SAMPLE_KFS_EMI = 5_000;

export const SAMPLE_KFS_CLAUSE_BOXES = {
  quoteValidity: { page: 1, x: 60, y: 124, width: 470, height: 18 },
  insurance: { page: 1, x: 60, y: 214, width: 470, height: 18 },
  penalCharges: { page: 1, x: 60, y: 244, width: 470, height: 18 },
  foreclosure: { page: 1, x: 60, y: 274, width: 470, height: 18 },
  coolingOff: { page: 1, x: 60, y: 304, width: 470, height: 18 },
  unstatedCharges: { page: 1, x: 60, y: 334, width: 470, height: 18 },
} as const;
