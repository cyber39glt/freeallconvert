// Reads the form and shows the results. All arithmetic is in lib/salary.ts.
// Nothing typed here is stored or sent anywhere.
import { $, el } from '../lib/dom.ts';
import { calculatePay, CURRENCIES, formatNaira, parseAmount, type Currency, type PayAmounts } from '../lib/salary.ts';

/** A table cell whose label is shown when rows are stacked on a phone. */
function labelled(label: string, text: string): HTMLTableCellElement {
  const cell = el('td', { textContent: text });
  cell.dataset.label = label;
  return cell;
}

export default function init(root: HTMLElement): void {
  const field = (name: string) => $<HTMLInputElement>(root, `[data-${name}]`);
  const amount = field('amount');
  const rate = field('rate');
  const fee = field('fee');
  const rent = field('rent');
  const other = field('other');
  const includeTax = field('include-tax');
  const currency = $<HTMLSelectElement>(root, '[data-currency]');
  const period = $<HTMLSelectElement>(root, '[data-period]');

  // Each currency has its own rate, so switching never reuses the wrong one.
  const rates: Partial<Record<Currency, string>> = {};
  let shownCurrency = currency.value as Currency;

  /** An empty optional field counts as zero. Returns null for a bad entry. */
  function read(input: HTMLInputElement, { optional = false, max = Number.POSITIVE_INFINITY } = {}): number | null {
    const empty = !input.value.trim();
    const value = empty ? (optional ? 0 : null) : parseAmount(input.value);
    const invalid = value === null ? !empty : value > max;
    input.setAttribute('aria-invalid', String(invalid));
    $(root, `#${input.id}-error`).hidden = !invalid;
    return invalid ? null : value;
  }

  const show = (key: string, text: string) => ($(root, `[data-out="${key}"]`).textContent = text);

  function update(): void {
    const code = currency.value as Currency;
    $(root, '[data-rate-label]').textContent = `Exchange rate: ₦ for 1 ${code}`;
    $(root, '[data-symbol]').textContent = CURRENCIES[code].symbol;
    $(root, '[data-tax-fields]').hidden = !includeTax.checked;

    const income = read(amount);
    const naira = read(rate);
    const feePercent = read(fee, { optional: true, max: 100 });
    const annualRent = includeTax.checked ? read(rent, { optional: true }) : 0;
    const deductions = includeTax.checked ? read(other, { optional: true }) : 0;

    const complete =
      income !== null && naira !== null && naira > 0 && feePercent !== null && annualRent !== null && deductions !== null;
    $(root, '[data-results]').hidden = !complete;
    $(root, '[data-prompt]').hidden = complete;
    if (!complete) {
      show('summary', '');
      return;
    }

    const pay = calculatePay({
      amount: income,
      period: period.value as 'monthly' | 'annual',
      rate: naira,
      feePercent,
      includeTax: includeTax.checked,
      annualRent: annualRent,
      otherDeductions: deductions,
    });

    for (const span of ['monthly', 'annual'] as const) {
      const values: PayAmounts = pay[span];
      show(`${span}-gross`, formatNaira(values.gross));
      show(`${span}-fee`, formatNaira(values.fee ? -values.fee : 0));
      show(`${span}-tax`, pay.tax ? formatNaira(values.tax ? -values.tax : 0) : 'Not included');
      show(`${span}-net`, formatNaira(values.net));
    }
    show('headline', formatNaira(period.value === 'monthly' ? pay.monthly.net : pay.annual.net));
    show('headline-label', `Estimated ${period.value === 'monthly' ? 'monthly' : 'yearly'} take-home${pay.tax ? ' after fees and tax' : ' after fees, before tax'}`);
    // A short message for screen readers, instead of reading the whole table.
    show('summary', `Estimated monthly take-home ${formatNaira(pay.monthly.net)}.`);

    const breakdown = $(root, '[data-breakdown]');
    breakdown.hidden = !pay.tax;
    if (!pay.tax) return;
    show('chargeable', formatNaira(pay.tax.chargeable));
    show('rent-relief', formatNaira(pay.tax.rentRelief));
    show('other-deductions', formatNaira(pay.tax.otherDeductions));
    show('total-tax', formatNaira(pay.tax.tax));
    show('effective-rate', pay.annual.gross > 0 ? `${((pay.tax.tax / pay.annual.gross) * 100).toFixed(1)}%` : '0.0%');
    $(root, '[data-exempt]').hidden = !(pay.tax.minimumWageExempt && pay.annual.gross > 0);
    $(root, '[data-bands]').replaceChildren(
      ...pay.tax.bands.map((band) => {
        const range = Number.isFinite(band.to)
          ? `${band.from ? 'Next' : 'First'} ${formatNaira(band.to - band.from)}`
          : `Above ${formatNaira(band.from)}`;
        return el(
          'tr',
          { className: band.taxable > 0 ? '' : 'text-muted' },
          el('th', { scope: 'row', textContent: range }),
          el('td', { textContent: `${Math.round(band.rate * 100)}%` }),
          labelled('In band', formatNaira(band.taxable)),
          labelled('Tax', formatNaira(band.tax)),
        );
      }),
    );
  }

  currency.addEventListener('change', () => {
    rates[shownCurrency] = rate.value;
    shownCurrency = currency.value as Currency;
    rate.value = rates[shownCurrency] ?? '';
    update();
  });
  root.addEventListener('input', update);
  period.addEventListener('change', update);
  includeTax.addEventListener('change', update);
  $<HTMLFormElement>(root, 'form').addEventListener('submit', (event) => event.preventDefault());

  root.querySelectorAll<HTMLInputElement>('input, select').forEach((control) => (control.disabled = false));
  update(); // The browser may restore typed values after "Back".
}
