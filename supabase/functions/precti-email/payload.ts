// Čistá logika bez závislostí (jde spustit i v testech): ověření vstupu od skriptu v Gmailu
// a sestavení JSON pro databázovou funkci ingest_event z odpovědi modelu.
// Co model vrátí, se bere jako nedůvěryhodné: přenese se jen to, co je zde výslovně vyjmenováno.

export type Zprava = { message_id: string; thread_id: string; date: string; subject: string; body: string; od: string }

export const MAX_ZPRAV = 10
const MAX_TELO = 24000

const TYPY = ['objednano', 'na_ceste', 'dorucuje_kuryr', 'k_vyzvednuti', 'pripomenuti', 'vyzvednuto', 'doruceno', 'zruseno', 'ignorovano']
const DORUCENI = ['box', 'vydejni_misto', 'prodejna', 'kuryr']

const jeText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

// Ověří a ořízne jednu zprávu od skriptu. Vrací null, když je neplatná.
export function overZpravu(v: unknown): Zprava | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (!jeText(o.message_id, 300) || !o.message_id) return null
  if (!jeText(o.thread_id, 300)) return null
  if (!jeText(o.date, 60) || !casSPasmem(o.date)) return null
  if (typeof o.subject !== 'string' || typeof o.body !== 'string') return null
  return {
    message_id: o.message_id,
    thread_id: o.thread_id,
    od: typeof o.od === 'string' ? (domenaObchodu(o.od) ?? '') : '',
    date: new Date(o.date).toISOString(),
    subject: o.subject.slice(0, 300),
    body: o.body.slice(0, MAX_TELO),
  }
}

// Doména webu obchodu pro logo. Přijme i celou adresu nebo e-mail, vrátí jen holou doménu malými písmeny.
// Odmítne IP adresy, interní názvy, e-mailové služby a dopravce (jejich logo není logo obchodu).
const DOMENA = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const NE_OBCHOD = new Set([
  'seznam.cz', 'email.cz', 'post.cz', 'centrum.cz', 'volny.cz', 'atlas.cz', 'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'icloud.com', 'yahoo.com', 'proton.me', 'protonmail.com', 'zasilkovna.cz', 'packeta.com', 'ppl.cz', 'dpd.cz', 'dpd.com',
  'dhl.com', 'dhl.de', 'gls-czech.com', 'gls-group.eu', 'balikovna.cz', 'ceskaposta.cz', 'posta.cz', 'balikobot.cz', 'ups.com', 'fedex.com',
])
export function domenaObchodu(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 300) return null
  let t = v.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^.*@/, '').split(/[/?#:\s>]/)[0]
  t = t.replace(/^www\./, '').replace(/\.$/, '')
  if (!DOMENA.test(t) || t.length > 100) return null
  // jen registrovatelná doména: mail.kavaprodej.cz -> kavaprodej.cz
  const dily = t.split('.')
  const dvouurovnove = ['co.uk', 'com.pl', 'com.tr']
  const konec = dily.slice(-2).join('.')
  const reg = dvouurovnove.includes(konec) ? dily.slice(-3).join('.') : konec
  return NE_OBCHOD.has(reg) ? null : reg
}

// Platné datum a čas s časovým pásmem (Z nebo ±hh:mm), jak ho vyžaduje databáze.
export function casSPasmem(s: unknown): s is string {
  return typeof s === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(s) && !Number.isNaN(Date.parse(s))
}

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined
  const t = v.trim().slice(0, max)
  return t === '' ? undefined : t
}
const cislo = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined
const seznam = (v: unknown, maxPocet: number, maxDelka: number): string[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = v.map((x) => text(x, maxDelka)).filter((x): x is string => !!x).slice(0, maxPocet)
  return out.length ? out : undefined
}
const bezPrazdnych = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

// Sestaví JSON pro ingest_event. message_id a thread_id jsou vždy od skriptu, nikdy od modelu.
export function sestavPayload(z: Zprava, vystup: unknown): Record<string, unknown> {
  const m = (vystup && typeof vystup === 'object' ? vystup : {}) as Record<string, unknown>
  const typ = typeof m.event_type === 'string' && TYPY.includes(m.event_type) ? m.event_type : 'ignorovano'
  const jistota = cislo(m.confidence, 0, 1) ?? 0.5
  const kdy = casSPasmem(m.occurred_at) && Date.parse(m.occurred_at) < Date.now() + 86400000 ? m.occurred_at : z.date
  const zaklad = { message_id: z.message_id, thread_id: z.thread_id, occurred_at: kdy, event_type: typ, confidence: jistota }
  if (typ === 'ignorovano') return zaklad

  const polozky = (Array.isArray(m.items) ? m.items : []).slice(0, 50).flatMap((p) => {
    const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>
    const name = text(o.name, 300)
    return name ? [bezPrazdnych({ name, qty: cislo(o.qty, 0, 100000), price: cislo(o.price, 0, 10000000) })] : []
  })
  const p = (m.pickup && typeof m.pickup === 'object' ? m.pickup : {}) as Record<string, unknown>
  const pickup = bezPrazdnych({
    name: text(p.name, 200),
    address: text(p.address, 300),
    lat: cislo(p.lat, -90, 90),
    lng: cislo(p.lng, -180, 180),
    opening_hours: text(p.opening_hours, 300),
    code: text(typeof p.code === 'string' ? p.code.replace(/\D/g, '') : undefined, 30),
    deadline: casSPasmem(p.deadline) ? p.deadline : undefined,
  })
  const doruceni = typeof m.delivery_type === 'string' && DORUCENI.includes(m.delivery_type) ? m.delivery_type : undefined
  const ocekavane = typeof m.expected_delivery === 'string' && /^\d{4}-\d\d-\d\d$/.test(m.expected_delivery) ? m.expected_delivery : undefined

  return bezPrazdnych({
    ...zaklad,
    shop: text(m.shop, 200),
    carrier: text(m.carrier, 100),
    delivery_type: doruceni,
    order_numbers: seznam(m.order_numbers, 20, 100),
    tracking_numbers: seznam((m.tracking_numbers as unknown[] | undefined)?.map?.((t) => (typeof t === 'string' ? t.replace(/\s+/g, '') : t)), 20, 100),
    items: polozky.length ? polozky : undefined,
    total_price: cislo(m.total_price, 0, 100000000),
    currency: text(m.currency, 10),
    pickup: Object.keys(pickup).length ? pickup : undefined,
    expected_delivery: ocekavane,
    courier_phone: text(m.courier_phone, 40),
    shop_domain: domenaObchodu(m.shop_domain) ?? undefined,
  })
}

// Schéma odpovědi modelu (strukturovaný výstup). API povoluje nejvýš 16 polí s unijním typem (null),
// proto se nic neřeší přes null: neznámý text je prázdný řetězec, neznámé číslo se vynechá.
const txt = { type: 'string' }
const cis = { type: 'number' }
export const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['occurred_at', 'event_type', 'confidence', 'shop', 'carrier', 'delivery_type', 'order_numbers', 'tracking_numbers', 'items', 'currency', 'pickup', 'expected_delivery', 'courier_phone', 'shop_domain'],
  properties: {
    occurred_at: txt,
    event_type: { type: 'string', enum: TYPY },
    confidence: cis,
    shop: txt,
    carrier: txt,
    delivery_type: { type: 'string', enum: ['', ...DORUCENI] },
    order_numbers: { type: 'array', items: txt },
    tracking_numbers: { type: 'array', items: txt },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name'],
        properties: { name: txt, qty: cis, price: cis },
      },
    },
    total_price: cis,
    currency: txt,
    pickup: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'address', 'opening_hours', 'code', 'deadline'],
      properties: { name: txt, address: txt, lat: cis, lng: cis, opening_hours: txt, code: txt, deadline: txt },
    },
    expected_delivery: txt,
    courier_phone: txt,
    shop_domain: txt,
  },
} as const
