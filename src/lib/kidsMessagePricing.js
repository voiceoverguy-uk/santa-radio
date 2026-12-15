export const KIDS_PRICE_CHANGE = Date.parse('2026-12-16T00:00:00Z');
export const ORIGINAL_KIDS_AMOUNT = 650;
export const NEW_KIDS_AMOUNT = 500;

export function kidsMessageAmount(now = Date.now()) {
  return now < KIDS_PRICE_CHANGE ? ORIGINAL_KIDS_AMOUNT : NEW_KIDS_AMOUNT;
}

export function priceLabel(pence) {
  if (pence === null) return '£6.50 until 15 Dec 2026 · £5 from 16 Dec 2026';
  return '£' + (pence / 100).toFixed(pence % 100 === 0 ? 0 : 2);
}
