const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"] as const;

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function twoDigits(value: number): string {
  if (value < 20) return ONES[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return ones ? `${TENS[tens]} ${ONES[ones]}` : TENS[tens];
}

function threeDigits(value: number): string {
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(`${ONES[hundreds]} hundred`);
  if (remainder) parts.push(twoDigits(remainder));
  return parts.join(" ");
}

export function numberToIndianWords(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Math.round(Math.abs(value));
  if (rounded === 0) return "Zero";

  const crore = Math.floor(rounded / 10_000_000);
  const afterCrore = rounded % 10_000_000;
  const lakh = Math.floor(afterCrore / 100_000);
  const afterLakh = afterCrore % 100_000;
  const thousand = Math.floor(afterLakh / 1_000);
  const hundred = afterLakh % 1_000;

  const parts: string[] = [];
  if (crore) parts.push(`${numberToIndianWords(crore)} crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} thousand`);
  if (hundred) parts.push(threeDigits(hundred));

  return titleCase(parts.join(" "));
}

export function formatINRInWords(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "";
  return `${numberToIndianWords(value)} rupees`;
}
