// Živá zkouška: pošle šest vzorových e-mailů skutečnému modelu a porovná výsledek s tests/ocekavane.json.
// Spouští ji jen ručně workflow „Zkouška čtení e-mailů“ (stojí haléře). Potřebuje ANTHROPIC_API_KEY.
import Anthropic from '@anthropic-ai/sdk'
import { readFileSync, readdirSync } from 'node:fs'
import { SCHEMA, overZpravu, sestavPayload } from '../../supabase/functions/precti-email/payload.ts'
import { SYSTEM } from '../../supabase/functions/precti-email/pravidla.ts'

const klient = new Anthropic()
const ocekavane = JSON.parse(readFileSync('tests/ocekavane.json', 'utf8'))
let chyby = 0
let vstup = 0, vystup = 0

for (const soubor of readdirSync('tests/vzorky').filter((f) => f.endsWith('.txt')).sort()) {
  const telo = readFileSync(`tests/vzorky/${soubor}`, 'utf8')
  const ref = JSON.parse(readFileSync(`tests/ingest/payloady/${soubor}.json`, 'utf8'))
  const z = overZpravu({ message_id: soubor, thread_id: 'v', date: ref.occurred_at, subject: 'Fwd: zásilka', body: telo })!
  const o = await klient.messages.create({
    model: 'claude-haiku-5-5', max_tokens: 4000, system: SYSTEM,
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: `Datum a čas doručení do schránky: ${z.date}\n<email>\nPředmět: ${z.subject}\n\n${z.body}\n</email>` }],
  })
  vstup += o.usage.input_tokens; vystup += o.usage.output_tokens
  const blok = o.content.find((b) => b.type === 'text')
  const p = sestavPayload(z, JSON.parse(blok && blok.type === 'text' ? blok.text : '{}')) as Record<string, any>
  const co = ocekavane[soubor] ?? {}
  const pick = p.pickup ?? {}
  const skutecne: Record<string, unknown> = {
    event_type: p.event_type, carrier: p.carrier, delivery_type: p.delivery_type,
    order_numbers: (p.order_numbers ?? []).join(','), tracking_numbers: (p.tracking_numbers ?? []).join(','),
    pickup_code: pick.code ?? null, pickup_address: pick.address ?? null, items_count: (p.items ?? []).length,
    deadline: pick.deadline ? Date.parse(pick.deadline) : null,
  }
  console.log(`\n${soubor}`)
  for (const [k, v] of Object.entries(co)) {
    const chci = k === 'order_numbers' || k === 'tracking_numbers' ? (v as string[]).join(',') : k === 'deadline' && v ? Date.parse(v as string) : v
    const ok = k === 'pickup_address' && typeof v === 'string' ? String(skutecne[k] ?? '').length > 0 : skutecne[k] === chci
    if (!ok) chyby++
    console.log(`  ${ok ? 'ok   ' : 'CHYBA'} ${k}${ok ? '' : `: čekáno [${chci}], je [${skutecne[k]}]`}`)
  }
}
console.log(`\nSpotřeba: ${vstup} vstupních a ${vystup} výstupních tokenů (asi ${((vstup * 0.1 + vystup * 0.5) / 1e6 * 23).toFixed(2)} Kč)`)
console.log(chyby ? `NĚCO SELHALO (${chyby})` : 'VŠE V POŘÁDKU')
process.exit(chyby ? 1 : 0)
