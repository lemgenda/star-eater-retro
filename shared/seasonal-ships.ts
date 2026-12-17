/** Seasonal ship availability, evaluated by UTC calendar date on client and server. */
export function isSantaShipAvailable(date: Date = new Date()): boolean {
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  return (month === 11 && day >= 15) || (month === 0 && day <= 15);
}
