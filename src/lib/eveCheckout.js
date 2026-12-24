// This tab records only the referral. Eligibility and pricing live on the server.
const key = 'santa-popup-eve-2026';
const end = Date.parse('2026-12-25T00:00:00Z');
export function rememberEveOffer() {
  try { sessionStorage.setItem(key, String(end)); } catch { /* Manual code remains available. */ }
}
export function eveHeaders() {
  try {
    if (Date.now() < end && sessionStorage.getItem(key) === String(end)) {
      return { 'X-Santa-Offer': 'eve-popup' };
    }
  } catch { /* Browser storage is optional. */ }
  return {};
}
