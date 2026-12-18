// Money is always integer paise (₹1 = 100). Format for display only.

const whole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const exact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/** 99900 → "₹999"; 14980 → "₹149.80" (hides .00 for whole rupees). */
export function formatMoney(paise) {
  if (!Number.isInteger(paise)) return '';
  return paise % 100 === 0 ? whole.format(paise / 100) : exact.format(paise / 100);
}

/**
 * Admin input "1,299.5" → 129950. String-based, so no floating point is involved.
 * Returns null when the input isn't a valid amount with at most 2 decimals.
 */
export function rupeesToPaise(input) {
  const s = String(input ?? '')
    .trim()
    .replace(/[₹,\s]/g, '');
  const m = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
}

/** 129950 → "1299.50" for admin inputs (no grouping, no symbol). */
export function paiseToRupeesInput(paise) {
  if (!Number.isInteger(paise)) return '';
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return p === 0 ? String(r) : `${r}.${String(p).padStart(2, '0')}`;
}
