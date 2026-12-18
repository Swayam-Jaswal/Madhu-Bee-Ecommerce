// Display dates in India time: "18 Dec 2026" and "18 Dec 2026, 6:37 pm".
const TZ = 'Asia/Kolkata';
const dateFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: TZ,
});
const timeFmt = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: TZ,
});

export function formatDate(value) {
  if (!value) return '';
  return dateFmt.format(new Date(value)).replace(/\./g, '');
}

export function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${formatDate(d)}, ${timeFmt.format(d).replace(/\s?(AM|PM)$/i, (m) => ` ${m.trim().toLowerCase()}`)}`;
}
