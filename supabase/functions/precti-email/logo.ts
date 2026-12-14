// Stažení ikony webu obchodu (favicon) na serveru. Doména pochází z e-mailu, tedy je nedůvěryhodná:
// stahuje se jen přes https z veřejného názvu domény (žádné IP adresy, porty ani interní názvy),
// přesměrování se hlídají, čas i velikost jsou omezené a typ obrázku se pozná podle obsahu, ne podle hlavičky.
import { domenaObchodu } from './payload.ts'

const MAX_LOGO = 60000
const MAX_HTML = 300000
const MAX_PRESMEROVANI = 3
const DOMENA = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/

export type Stahni = (url: string, init?: RequestInit) => Promise<Response>

// Smí se tahle adresa stáhnout?
export function bezpecnaAdresa(u: URL): boolean {
  return u.protocol === 'https:' && u.port === '' && !u.username && !u.password && DOMENA.test(u.hostname) &&
    !/\.(local|localhost|internal|lan|home|corp)$/.test(u.hostname)
}

// Pozná obrázek podle prvních bajtů.
export function rozpoznejObrazek(b: Uint8Array): string | null {
  const h = (...v: number[]) => v.every((x, i) => b[i] === x)
  if (h(0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (h(0x00, 0x00, 0x01, 0x00)) return 'image/x-icon'
  if (h(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (h(0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (h(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp'
  return null
}

// Z HTML vybere adresy ikon: nejdřív apple-touch-icon (větší), potom běžné ikony.
export function najdiIkony(html: string, zaklad: URL): string[] {
  const nalezene: { href: string; vaha: number }[] = []
  for (const m of html.slice(0, MAX_HTML).matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    const rel = /\brel\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]?.toLowerCase() ?? ''
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]
    if (!href || !/\bicon\b|apple-touch-icon/.test(rel)) continue
    if (/\.svg(\?|$)/i.test(href)) continue // SVG se nevkládá
    let url: URL
    try { url = new URL(href, zaklad) } catch { continue }
    if (!bezpecnaAdresa(url)) continue
    nalezene.push({ href: url.href, vaha: rel.includes('apple-touch-icon') ? 0 : rel.includes('shortcut') ? 2 : 1 })
  }
  return [...new Set(nalezene.sort((a, b) => a.vaha - b.vaha).map((x) => x.href))].slice(0, 4)
}

async function nacti(stahni: Stahni, url: string, maxBajtu: number): Promise<{ bytes: Uint8Array; typ: string } | null> {
  let cil = new URL(url)
  for (let i = 0; i <= MAX_PRESMEROVANI; i++) {
    if (!bezpecnaAdresa(cil)) return null
    const odp = await stahni(cil.href, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Hoskuryr/1.0)', Accept: 'image/*,text/html;q=0.8,*/*;q=0.5' } })
    if (odp.status >= 300 && odp.status < 400) {
      const loc = odp.headers.get('location')
      if (!loc) return null
      try { cil = new URL(loc, cil) } catch { return null }
      continue
    }
    if (!odp.ok || !odp.body) return null
    const delka = Number(odp.headers.get('content-length') ?? 0)
    if (delka > maxBajtu) return null
    const casti: Uint8Array[] = []
    let celkem = 0
    const ctecka = odp.body.getReader()
    while (true) {
      const { done, value } = await ctecka.read()
      if (done) break
      celkem += value.length
      if (celkem > maxBajtu) { await ctecka.cancel(); return null }
      casti.push(value)
    }
    const bytes = new Uint8Array(celkem)
    let o = 0
    for (const c of casti) { bytes.set(c, o); o += c.length }
    return { bytes, typ: (odp.headers.get('content-type') ?? '').toLowerCase() }
  }
  return null
}

const base64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 8000) s += String.fromCharCode(...b.subarray(i, i + 8000))
  return btoa(s)
}

// Najde a stáhne ikonu webu. Vrací null, když se nepodaří.
export async function ziskejLogo(domena: string, stahni: Stahni = fetch): Promise<{ mime: string; data: string } | null> {
  const d = domenaObchodu(domena)
  if (!d) return null
  const adresy: string[] = []
  let zaklad = new URL(`https://${d}/`)
  // Titulní stránka (nejdřív holá doména, pak s „www.“): z ní se přečtou odkazy na ikony.
  for (const host of [d, `www.${d}`]) {
    try {
      const url = new URL(`https://${host}/`)
      const stranka = await nacti(stahni, url.href, MAX_HTML)
      if (stranka && stranka.typ.includes('html')) {
        zaklad = url
        adresy.push(...najdiIkony(new TextDecoder().decode(stranka.bytes), url))
        break
      }
    } catch { /* zkusí se další varianta */ }
  }
  adresy.push(new URL('/favicon.ico', zaklad).href, new URL('/apple-touch-icon.png', zaklad).href)
  if (zaklad.hostname === d) adresy.push(`https://www.${d}/favicon.ico`)
  // Poslední záchrana, když web boty nepustí: veřejná služba ikon (dozví se jen doménu obchodu, ne kdo se ptá).
  adresy.push(`https://icons.duckduckgo.com/ip3/${d}.ico`)
  for (const a of [...new Set(adresy)]) {
    try {
      const obr = await nacti(stahni, a, MAX_LOGO)
      const mime = obr && obr.bytes.length > 60 ? rozpoznejObrazek(obr.bytes) : null
      if (obr && mime) return { mime, data: base64(obr.bytes) }
    } catch { /* zkusí se další adresa */ }
  }
  return null
}
