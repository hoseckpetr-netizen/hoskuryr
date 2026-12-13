const DAY = 86_400_000

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** 9. 12. (bez nul na začátku) */
export const fmtDate = (iso: string | Date) => {
  const d = new Date(iso)
  return `${d.getDate()}. ${d.getMonth() + 1}.`
}

export const fmtTime = (iso: string | Date) => {
  const d = new Date(iso)
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const fmtDateTime = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`

const MONTHS = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec']
export const monthLabel = (iso: string) => {
  const d = new Date(iso)
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** Počet kalendářních dnů do data (0 = dnes, záporné = po termínu). */
export const daysUntil = (iso: string, now = new Date()) =>
  Math.round((startOfDay(new Date(iso)).getTime() - startOfDay(now).getTime()) / DAY)

export const isOverdue = (deadline: string | null, now = new Date()) =>
  !!deadline && new Date(deadline).getTime() < now.getTime()

export const isToday = (iso: string | null, now = new Date()) => !!iso && daysUntil(iso, now) === 0

export const pluralZasilky = (n: number) => (n === 1 ? 'zásilka' : n >= 2 && n <= 4 ? 'zásilky' : 'zásilek')

export const formatPrice = (n: number | null, currency: string) =>
  n == null ? '—' : `${n.toLocaleString('cs-CZ')} ${currency === 'CZK' ? 'Kč' : currency}`

/** Kód po třech číslicích: 482910 → 482 910 */
export const spaceCode = (c: string) => (/^\d{6}$/.test(c) ? `${c.slice(0, 3)} ${c.slice(3)}` : c)

export const itemsSummary = (items: { name: string; qty: number }[]) => {
  if (!items.length) return 'Bez popisu'
  const first = items[0].qty > 1 ? `${items[0].name} ×${items[0].qty}` : items[0].name
  return items.length > 1 ? `${first} + ${items.length - 1} další` : first
}

export const mapsLink = (s: { pickup_lat: number | null; pickup_lng: number | null; pickup_address: string; pickup_name: string }) => {
  const dest = s.pickup_lat != null && s.pickup_lng != null ? `${s.pickup_lat},${s.pickup_lng}` : `${s.pickup_name} ${s.pickup_address}`
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`
}

/** Posledních 60 dní žádná zpráva o zásilce, která je pořád jen „Objednáno“. */
export const STALE_DAYS = 60
export const isStale = (s: { status: string; created_at: string; events: { at: string }[] }, now = new Date()) => {
  if (s.status !== 'objednano') return false
  const last = Math.max(new Date(s.created_at).getTime(), ...s.events.map((e) => new Date(e.at).getTime()))
  return now.getTime() - last > STALE_DAYS * DAY
}

/** Zásilka má místo, kam jde navigovat. */
export const canNavigate = (s: { delivery_type: string; pickup_lat: number | null; pickup_lng: number | null; pickup_address: string }) =>
  s.delivery_type !== 'kuryr' && ((s.pickup_lat != null && s.pickup_lng != null) || !!s.pickup_address)
