const ukMonth = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', month: 'numeric',
});

export const requestModes = ['auto', 'on', 'paid', 'off'];

export function nameRequestsOpen(now = new Date(), mode = 'auto', paid = false) {
  return mode === 'auto' ? Number(ukMonth.format(now)) >= 11 : mode === 'on' || (mode === 'paid' && paid);
}

export const NAME_REQUESTS_CLOSED = 'New name requests reopen on 1 November. You can still choose from Santa’s existing recorded names all year.';
