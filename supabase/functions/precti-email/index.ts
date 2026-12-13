// Čte e-maily o zásilkách. Volá ji skript v Gmailu (Apps Script) s tajným heslem.
// Postup: ověřit heslo → vyřadit už zpracované zprávy (za ty se neplatí) → předat text modelu Claude
// (bez nástrojů, jen text → strukturovaná data) → zapsat přes databázovou funkci ingest_event.
// Text e-mailu je nedůvěryhodný: model z něj smí jen vyplnit pole schématu, o zbytek se stará payload.ts.
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { MAX_ZPRAV, SCHEMA, overZpravu, sestavPayload, type Zprava } from './payload.ts'
import { SYSTEM } from './pravidla.ts'
import { ziskejLogo } from './logo.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const API_KEY = Deno.env.get('ANTHROPIC_API_KEY')
const SECRET = Deno.env.get('INGEST_SECRET')?.trim() // mezery a konce řádků kolem hesla se ignorují
const MODEL = 'claude-haiku-5-5'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Porovnání hesel bez prozrazení času (po bajtech).
function stejne(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b)
  let d = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return d === 0
}

async function precti(client: Anthropic, z: Zprava): Promise<unknown> {
  const odpoved = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: SYSTEM,
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: `Datum a čas doručení do schránky: ${z.date}${z.od ? `\nDoména odesílatele: ${z.od}` : ''}\n<email>\nPředmět: ${z.subject}\n\n${z.body}\n</email>`,
    }],
  })
  if (odpoved.stop_reason !== 'end_turn') throw new Error(`model skončil: ${odpoved.stop_reason}`)
  const blok = odpoved.content.find((b) => b.type === 'text')
  if (!blok || blok.type !== 'text') throw new Error('model nevrátil text')
  return JSON.parse(blok.text)
}

// Doplní loga obchodů: stáhne ikonu webu u domén, které ji ještě nemají (nebo se před týdnem nepovedla).
async function doplnLoga(db: ReturnType<typeof createClient>, max: number) {
  try {
    const { data: zasilky } = await db.from('shipments').select('shop_domain').neq('shop_domain', '')
    const domeny = [...new Set((zasilky ?? []).map((r: { shop_domain: string }) => r.shop_domain))]
    if (!domeny.length) return
    const { data: mam } = await db.from('shop_logos').select('domain, ok, fetched_at').in('domain', domeny)
    const tyden = Date.now() - 7 * 86400000
    const hotove = new Map((mam ?? []).map((r: { domain: string; ok: boolean; fetched_at: string }) => [r.domain, r]))
    const chybi = domeny.filter((d) => {
      const r = hotove.get(d)
      return !r || (!r.ok && Date.parse(r.fetched_at) < tyden)
    }).slice(0, max)
    for (const domain of chybi) {
      const logo = await ziskejLogo(domain).catch(() => null)
      await db.from('shop_logos').upsert({ domain, ok: !!logo, mime: logo?.mime ?? null, data: logo?.data ?? null, fetched_at: new Date().toISOString() })
    }
  } catch (e) {
    console.error('loga:', String((e as Error).message).slice(0, 200))
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Povolena je jen metoda POST.' }, 405)
  if (!SECRET || !API_KEY) return json({ error: 'Chybí tajné klíče (ANTHROPIC_API_KEY, INGEST_SECRET).' }, 503)
  if (!stejne((req.headers.get('x-ingest-secret') ?? '').trim(), SECRET)) return json({ error: 'Neplatné heslo.' }, 401)

  const telo = await req.json().catch(() => null)
  const vstup: unknown[] = Array.isArray(telo?.messages) ? telo.messages : []
  if (vstup.length > MAX_ZPRAV) return json({ error: `Nejvýše ${MAX_ZPRAV} zpráv najednou.` }, 400)
  const zpravy = vstup.map(overZpravu)
  if (zpravy.some((z) => z === null)) return json({ error: 'Neplatná zpráva.' }, 400)

  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  const vysledky: { message_id: string; result: string; error?: string }[] = []

  // Už zpracované zprávy se přeskočí (a neplatí se za ně).
  const ids = (zpravy as Zprava[]).map((z) => z.message_id)
  const { data: znamo, error: chybaZnamo } = ids.length ? await db.rpc('ingest_known', { ids }) : { data: [], error: null }
  if (chybaZnamo) return json({ error: 'Databáze neodpovídá.' }, 500)
  const hotovo = new Set<string>((znamo ?? []) as string[])

  const client = new Anthropic({ apiKey: API_KEY })
  let zapsano = 0, ignorovano = 0, chyb = 0
  for (const z of zpravy as Zprava[]) {
    if (hotovo.has(z.message_id)) { vysledky.push({ message_id: z.message_id, result: 'duplicate' }); continue }
    try {
      const payload = sestavPayload(z, await precti(client, z))
      const { data, error } = await db.rpc('ingest_event', { payload })
      if (error) throw new Error(error.message)
      const r = (data as { result?: string })?.result ?? 'unknown'
      vysledky.push({ message_id: z.message_id, result: r })
      if (r === 'ignored') ignorovano++
      else if (r === 'created' || r === 'updated') zapsano++
    } catch (e) {
      chyb++
      vysledky.push({ message_id: z.message_id, result: 'error', error: String((e as Error).message).slice(0, 300) })
    }
  }

  // Čas posledního čtení: při práci zapíše běh, jinak jen „tep“.
  if (zapsano + ignorovano + chyb > 0) {
    await db.rpc('ingest_finish', { p_processed: zapsano, p_ignored: ignorovano, p_errors: chyb, p_note: 'cloud' })
  } else {
    await db.rpc('ingest_heartbeat')
  }
  await doplnLoga(db, zpravy.length === 0 ? 6 : 3)
  return json({ results: vysledky })
})
