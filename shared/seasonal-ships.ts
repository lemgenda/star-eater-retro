/** Seasonal ship availability, evaluated in the game's Croatian calendar timezone. */
export function isSantaShipAvailable(date: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Zagreb',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);
  return (month === 12 && day >= 15) || (month === 1 && day <= 15);
}
