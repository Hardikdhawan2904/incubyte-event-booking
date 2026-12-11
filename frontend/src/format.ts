const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/** Prices arrive from the API as decimal strings ("4500.00"), never floats. */
export function formatRupees(amount: string): string {
  return amount.endsWith('.00') ? wholeRupees.format(Number(amount)) : rupees.format(Number(amount))
}

/** price × tickets in integer paise, so the total never picks up float error. */
export function totalPrice(price: string, tickets: number): string {
  const [whole, fraction = ''] = price.split('.')
  const paise = (Number(whole) * 100 + Number(fraction.padEnd(2, '0'))) * tickets
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`
}

// Every venue is in India, so a show's time is always given in IST.
const istParts = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

export function formatEventDate(iso: string): string {
  const part = Object.fromEntries(
    istParts.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
  )
  return `${part.weekday}, ${part.day} ${part.month}, ${part.hour}:${part.minute} ${part.dayPeriod.toUpperCase()}`
}
