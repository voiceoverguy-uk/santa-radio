import { useSyncExternalStore } from 'react';
import { KIDS_PRICE_CHANGE, NEW_KIDS_AMOUNT, kidsMessageAmount } from '../lib/kidsMessagePricing.js';

function subscribe(listener) {
  const remaining = KIDS_PRICE_CHANGE - Date.now();
  if (remaining <= 0) return () => {};
  const timer = window.setTimeout(listener, remaining);
  window.addEventListener('pageshow', listener);
  document.addEventListener('visibilitychange', listener);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('pageshow', listener);
    document.removeEventListener('visibilitychange', listener);
  };
}

export default function useKidsMessageAmount() {
  // Static pages built before the switch can be served on either side of midnight.
  return useSyncExternalStore(subscribe, kidsMessageAmount, () => Date.now() < KIDS_PRICE_CHANGE ? null : NEW_KIDS_AMOUNT);
}
