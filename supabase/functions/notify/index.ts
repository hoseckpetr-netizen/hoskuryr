// Odesílá Web Push upozornění. Dva způsoby volání:
//  1) bez těla / s prázdným tělem (plánovač každých 15 min a trigger „Doručuje kurýr“):
//     odešle, co je podle databáze právě na řadě. Cizí volající nemůže nic vymyslet,
//     funkce posílá jen to, co vybere databázová funkce notifikace_k_odeslani().
//  2) {"test": true} s přihlášením majitele: pošle zkušební upozornění.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY')
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')
const SITE = 'https://hoseckpetr-netizen.github.io/hoskuryr/'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

type Sub = { id: string; endpoint: string; p256dh: string; auth: string }

// Pošle jednu zprávu na všechny telefony. Vrací počet doručených; neplatné registrace smaže.
async function sendAll(db: ReturnType<typeof createClient>, subs: Sub[], payload: object): Promise<number> {
  let ok = 0
  const dead: string[] = []
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600 })
        ok++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) dead.push(s.id)
      }
    }),
  )
  if (dead.length) await db.from('push_subscriptions').delete().in('id', dead)
  return ok
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Povolena je jen metoda POST.' }, 405)
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ error: 'Chybí VAPID klíče (spusť v GitHubu akci „Vytvořit VAPID klíče“).' }, 503)
  webpush.setVapidDetails(SITE, VAPID_PUBLIC, VAPID_PRIVATE)

  const body = await req.json().catch(() => ({}))
  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  const { data: subs, error: subErr } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth')
  if (subErr) return json({ error: 'Nelze načíst registrace telefonů.' }, 500)

  // Zkušební upozornění: jen přihlášený majitel.
  if (body?.test === true) {
    const auth = req.headers.get('Authorization') ?? ''
    const user = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
    const { data: owner } = await user.rpc('is_owner')
    if (owner !== true) return json({ error: 'Nepovoleno.' }, 403)
    if (!subs?.length) return json({ error: 'Tento telefon není zaregistrovaný k upozorněním.' }, 409)
    const sent = await sendAll(db, subs, { title: 'Hoškurýr', body: 'Zkušební upozornění funguje.', tag: 'test', url: '#/' })
    return json({ sent, subscriptions: subs.length })
  }

  // Běžné odeslání podle pravidel v databázi.
  const { data: due, error } = await db.rpc('notifikace_k_odeslani')
  if (error) return json({ error: 'Nelze zjistit, co odeslat.' }, 500)
  if (!due?.length || !subs?.length) return json({ sent: 0, due: due?.length ?? 0 })

  let sent = 0
  for (const n of due as { shipment_id: string; kind: string; dedupe_key: string; title: string; body: string }[]) {
    // Nejdřív si upozornění „zabere“ zápisem do logu (unikátní klíč); souběžné volání ho tak nepošle podruhé.
    const { error: claim } = await db.from('notification_log').insert({ shipment_id: n.shipment_id, kind: n.kind, dedupe_key: n.dedupe_key })
    if (claim) continue
    const ok = await sendAll(db, subs, { title: n.title, body: n.body, tag: `${n.kind}-${n.shipment_id}`, url: `#/zasilka/${n.shipment_id}` })
    if (ok > 0) sent++
    else await db.from('notification_log').delete().match({ shipment_id: n.shipment_id, kind: n.kind, dedupe_key: n.dedupe_key })
  }
  return json({ sent, due: due.length })
})
