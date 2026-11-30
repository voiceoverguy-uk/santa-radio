// Suggest separators only when a name/age or explicit wish phrase is clear.
export function formatYouTubeWish(value) {
  const text = String(value ?? '').trim();
  const name = "[\\p{L}][\\p{L}’' .-]{0,60}?";
  const aged = new RegExp(`^(${name})\\s*[,–—-]?\\s*(\\d{1,2})(?:\\s*(?:years? old|yrs? old|yo))?\\s*[,–—-]?\\s+(.+)$`, 'iu');
  const match = text.match(aged);
  if (match) {
    const person = match[1].replace(/[\s,–—-]+$/u, '');
    const wish = match[3].replace(/^[,–—-]\s*/u, '');
    return `${person}, ${match[2]} - ${wish}`;
  }
  const explicit = text.match(new RegExp(`^(${name}),?\\s+((?:wants?|would like|wishes for|is asking for)\\s+.+)$`, 'iu'));
  if (explicit) return `${explicit[1].replace(/[,\s]+$/u, '')} - ${explicit[2]}`;
  return text;
}
