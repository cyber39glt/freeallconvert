// Pure salary and tax arithmetic for the USD to NGN calculator.
//
// Tax rules follow the Nigeria Tax Act, 2025 (Act No. 7), in force from
// 1 January 2026:
//   section 30        chargeable income = total income less eligible deductions;
//                     rent relief is 20% of annual rent, at most ₦500,000
//   section 58 and    rates in the Fourth Schedule; they do not apply to an
//   Fourth Schedule   individual earning the national minimum wage
// This is an estimate. Check the figures again whenever the law changes.

export interface TaxBand {
  width: number; // Naira in this band. The last band has no upper limit.
  rate: number;
}

export const TAX_BANDS: readonly TaxBand[] = [
  { width: 800_000, rate: 0 },
  { width: 2_200_000, rate: 0.15 },
  { width: 9_000_000, rate: 0.18 },
  { width: 13_000_000, rate: 0.21 },
  { width: 25_000_000, rate: 0.23 },
  { width: Number.POSITIVE_INFINITY, rate: 0.25 },
];

export const RENT_RELIEF_RATE = 0.2;
export const RENT_RELIEF_CAP = 500_000;
/** ₦70,000 a month. Update this if the National Minimum Wage changes. */
export const ANNUAL_MINIMUM_WAGE = 840_000;

export const CURRENCIES = {
  USD: { name: 'US dollar', symbol: '$' },
  GBP: { name: 'British pound', symbol: '£' },
  EUR: { name: 'Euro', symbol: '€' },
} as const;
export type Currency = keyof typeof CURRENCIES;

export const rentRelief = (annualRent: number): number => Math.min(annualRent * RENT_RELIEF_RATE, RENT_RELIEF_CAP);

export interface BandLine {
  from: number;
  to: number; // Infinity for the top band.
  rate: number;
  taxable: number; // Naira of income that falls in this band.
  tax: number;
}

export function bandBreakdown(chargeable: number): BandLine[] {
  let from = 0;
  return TAX_BANDS.map(({ width, rate }) => {
    const taxable = Math.min(width, Math.max(0, chargeable - from));
    const line = { from, to: from + width, rate, taxable, tax: taxable * rate };
    from += width;
    return line;
  });
}

export interface TaxInput {
  annualGross: number; // Naira.
  annualRent?: number;
  otherDeductions?: number; // Pension, NHF, NHIS, life insurance, mortgage interest.
}

export function estimateTax({ annualGross, annualRent = 0, otherDeductions = 0 }: TaxInput) {
  const relief = rentRelief(annualRent);
  const chargeable = Math.max(0, annualGross - relief - otherDeductions);
  const minimumWageExempt = annualGross <= ANNUAL_MINIMUM_WAGE;
  const bands = bandBreakdown(minimumWageExempt ? 0 : chargeable);
  const tax = bands.reduce((total, band) => total + band.tax, 0);
  return { rentRelief: relief, otherDeductions, chargeable, bands, tax, minimumWageExempt };
}

export interface PayInput {
  amount: number; // In the foreign currency.
  period: 'monthly' | 'annual';
  rate: number; // Naira for one unit of the foreign currency.
  feePercent: number;
  includeTax: boolean;
  annualRent?: number;
  otherDeductions?: number;
}

export interface PayAmounts {
  gross: number;
  fee: number;
  tax: number;
  net: number;
}

export function calculatePay(input: PayInput) {
  const annualGross = input.amount * (input.period === 'monthly' ? 12 : 1) * input.rate;
  const fee = annualGross * (input.feePercent / 100);
  // Tax is estimated on income before transfer fees, which is the cautious choice.
  const tax = input.includeTax
    ? estimateTax({ annualGross, annualRent: input.annualRent, otherDeductions: input.otherDeductions })
    : null;
  const taxAmount = tax?.tax ?? 0;
  const annual: PayAmounts = { gross: annualGross, fee, tax: taxAmount, net: annualGross - fee - taxAmount };
  const monthly: PayAmounts = { gross: annual.gross / 12, fee: fee / 12, tax: taxAmount / 12, net: annual.net / 12 };
  return { annual, monthly, tax };
}

/**
 * Reads a typed number. Commas as thousands separators are allowed. Returns null
 * for anything else, including negative numbers, so mistakes are never guessed at.
 */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$|^\.\d+$/.test(trimmed)) return null;
  const value = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(value) && value <= 1e12 ? value : null;
}

export function formatNaira(value: number): string {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '−' : ''}₦${Math.abs(rounded).toLocaleString('en-US')}`;
}
