// Whole entries only. Never match a substring of a real name.
const junk = new Set(['facebook', 'instagram', 'tiktok', 'youtube', 'google',
  'snapchat', 'whatsapp', 'qwerty', 'asdfgh', 'asdfghjkl', 'testtest']);

export function obviousJunk(name) {
  const text = name.normalize('NFKC').toLowerCase().replace(/[ -]/g, '');
  return junk.has(text) || /^([a-z])\1{5,}$/.test(text);
}

export function filteredRequest(row) {
  return !['both', 'paid'].includes(row.requestSource) && obviousJunk(row.name);
}
