// Measurement failure must never prevent a sharing.
export function trackElfShareClick() {
  try {
    const eventId = crypto.randomUUID();
    void fetch('/api/message-statistics', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      keepalive: true, credentials: 'omit',
      body: JSON.stringify({ action: 'elf-share-click', eventId }),
    }).catch(() => {});
  } catch { /* Unsupported/offline browsers can still share their elf name. */ }
}
