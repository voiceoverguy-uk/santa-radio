export function songSlug(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 120).replace(/^-|-$/g, '');
}

export function youtubeId(input) {
  const valid = value => /^[a-zA-Z0-9_-]{11}$/.test(value || '') ? value : '';
  if (valid(input)) return input;
  try {
    const url = new URL(input);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    const host = url.hostname.replace(/^(www|music|m)\./, '');
    if (host === 'youtu.be') return valid(url.pathname.split('/')[1]);
    if (!['youtube.com','youtube-nocookie.com'].includes(host)) return '';
    if (url.pathname === '/watch') return valid(url.searchParams.get('v'));
    return valid(url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]);
  } catch { return ''; }
}

export function splitCredit(line) {
  const match = /^(.*?)\s+[-–—]\s+(.+)$/.exec(line);
  return match ? {artist: match[1].trim(), song: match[2].trim()} : null;
}

export function fileDetails(name) {
  const base = name.replace(/\.(mp3|wav)$/i, '').replace(/_/g, ' ').trim();
  return splitCredit(base) || { artist: '', song: base };
}
