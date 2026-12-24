export const discountPrice = percent => '£' + (5 * (100 - percent) / 100).toFixed(2);
export const ukTime = date => new Intl.DateTimeFormat('en-GB', {
  day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/London',
}).format(new Date(date));
