// Expected tax figures are worked out by hand from the Fourth Schedule of the
// Nigeria Tax Act, 2025.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bandBreakdown, calculatePay, estimateTax, formatNaira, parseAmount, rentRelief, TAX_BANDS } from '../src/scripts/lib/salary.ts';

const taxOn = (chargeable) => bandBreakdown(chargeable).reduce((sum, band) => sum + band.tax, 0);
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`);

test('the bands are the ones in the Act', () => {
  assert.deepEqual(TAX_BANDS.map((b) => [b.width, b.rate]), [
    [800000, 0], [2200000, 0.15], [9000000, 0.18], [13000000, 0.21], [25000000, 0.23], [Infinity, 0.25],
  ]);
});

test('tax at the edge of every band', () => {
  const cases = [
    [0, 0], [800000, 0], [800001, 0.15], [3000000, 330000], [12000000, 1950000],
    [25000000, 4680000], [50000000, 10430000], [60000000, 12930000],
  ];
  for (const [income, tax] of cases) close(taxOn(income), tax);
});

test('the amounts in the bands add up to the chargeable income', () => {
  for (const income of [0, 500000, 4321000, 73000000]) {
    close(bandBreakdown(income).reduce((sum, band) => sum + band.taxable, 0), income);
  }
});

test('rent relief is 20% of rent, capped at 500,000', () => {
  assert.equal(rentRelief(0), 0);
  assert.equal(rentRelief(1000000), 200000);
  assert.equal(rentRelief(2500000), 500000);
  assert.equal(rentRelief(10000000), 500000);
});

test('deductions come off before the bands, including the 0% band', () => {
  const result = estimateTax({ annualGross: 6000000, annualRent: 1500000, otherDeductions: 400000 });
  assert.equal(result.rentRelief, 300000);
  assert.equal(result.chargeable, 5300000);
  close(result.tax, 330000 + 2300000 * 0.18);
});

test('deductions larger than income give zero, never a negative tax', () => {
  const result = estimateTax({ annualGross: 1000000, otherDeductions: 5000000 });
  assert.equal(result.chargeable, 0);
  assert.equal(result.tax, 0);
});

test('income up to the minimum wage is not taxed', () => {
  assert.deepEqual([estimateTax({ annualGross: 840000 }).tax, estimateTax({ annualGross: 840000 }).minimumWageExempt], [0, true]);
  const above = estimateTax({ annualGross: 840001 });
  assert.equal(above.minimumWageExempt, false);
  close(above.tax, 40001 * 0.15);
});

test('monthly pay: gross, fee, tax and net', () => {
  // $1,000 a month at 1,500 = 18,000,000 a year. Tax: 1,950,000 + 6,000,000 x 21% = 3,210,000.
  const pay = calculatePay({ amount: 1000, period: 'monthly', rate: 1500, feePercent: 2, includeTax: true });
  close(pay.annual.gross, 18000000);
  close(pay.annual.fee, 360000);
  close(pay.annual.tax, 3210000);
  close(pay.annual.net, 14430000);
  close(pay.monthly.net, 14430000 / 12);
});

test('annual and monthly entry of the same income agree', () => {
  const base = { rate: 1400, feePercent: 1, includeTax: true };
  assert.deepEqual(
    calculatePay({ ...base, amount: 2000, period: 'monthly' }),
    calculatePay({ ...base, amount: 24000, period: 'annual' }),
  );
});

test('turning tax off leaves only the fee', () => {
  const pay = calculatePay({ amount: 100, period: 'monthly', rate: 1000, feePercent: 10, includeTax: false });
  assert.equal(pay.tax, null);
  assert.equal(pay.annual.tax, 0);
  close(pay.monthly.net, 90000);
});

test('typed numbers are read strictly', () => {
  const good = [['5000', 5000], [' 1,250,000 ', 1250000], ['1,500.75', 1500.75], ['.5', 0.5], ['0', 0]];
  for (const [text, value] of good) assert.equal(parseAmount(text), value, text);
  for (const text of ['', '-5', 'abc', '1e6', '1,5', '12,34', '5.', '1 000', '$100', 'Infinity', '9'.repeat(20)]) {
    assert.equal(parseAmount(text), null, JSON.stringify(text));
  }
});

test('naira formatting', () => {
  assert.equal(formatNaira(1202500.4), '₦1,202,500');
  assert.equal(formatNaira(-1500), '−₦1,500');
  assert.equal(formatNaira(-0.2), '₦0');
});
