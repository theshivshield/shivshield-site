export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
export const usd = (n: number) => '$' + n.toLocaleString('en-US');

// Convert an IST date and time to a label in another time zone, e.g. "15:30 UK".
export function convertFromIst(date: string, time: string, timeZone: string) {
  const instant = new Date(`${date}T${time}:00+05:30`);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(instant);
}

export function longDate(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
