// Testy čisté logiky funkce precti-email (bez sítě a bez placení): node --test tests/precti-email/
import test from 'node:test'
import assert from 'node:assert/strict'
import { domenaObchodu, overZpravu, sestavPayload, SCHEMA } from '../../supabase/functions/precti-email/payload.ts'

const z = { message_id: 'm1', thread_id: 't1', date: '2026-12-07T12:05:00.000Z', subject: 'Fwd: x', body: 'text' }

test('overZpravu: platná zpráva se ořízne a datum se sjednotí', () => {
  const r = overZpravu({ message_id: 'a', thread_id: 'b', date: '2026-12-07T13:04:45+01:00', subject: 's'.repeat(500), body: 'x'.repeat(50000) })
  assert.ok(r)
  assert.equal(r.subject.length, 300)
  assert.equal(r.body.length, 24000)
  assert.equal(r.date, '2026-12-07T12:04:45.000Z')
})

test('overZpravu: neplatné vstupy se odmítnou', () => {
  for (const v of [null, 'x', {}, { message_id: '', thread_id: '', date: '2026-12-07T10:00:00Z', subject: '', body: '' },
    { message_id: 'a', thread_id: 'b', date: '2026-12-07', subject: '', body: '' },
    { message_id: 'a', thread_id: 'b', date: '2026-12-07T10:00:00Z', subject: 1, body: '' },
    { message_id: 'a'.repeat(301), thread_id: 'b', date: '2026-12-07T10:00:00Z', subject: '', body: '' }]) {
    assert.equal(overZpravu(v), null)
  }
})

test('sestavPayload: message_id a thread_id vždy od skriptu, ne od modelu', () => {
  const p = sestavPayload(z, { message_id: 'cizi', thread_id: 'cizi', event_type: 'objednano', confidence: 0.9, occurred_at: '2026-12-07T13:04:45+01:00' })
  assert.equal(p.message_id, 'm1')
  assert.equal(p.thread_id, 't1')
})

test('sestavPayload: neznámé klíče a prázdné hodnoty zmizí, kód jen číslice', () => {
  const p = sestavPayload(z, {
    event_type: 'k_vyzvednuti', confidence: 0.95, occurred_at: '2026-12-07T13:04:45+01:00', shop: ' Alza ', carrier: '', delivery_type: 'box',
    order_numbers: ['1000000001', ''], tracking_numbers: ['Z 100 000 0001'], items: [{ name: 'Věc', qty: null, price: 10 }, { name: '', qty: 1, price: 1 }],
    total_price: null, currency: 'CZK', expected_delivery: '2026-12-08', courier_phone: null,
    pickup: { name: 'Box', address: 'Ulice 1', lat: null, lng: 14.4, opening_hours: null, code: '123 456', deadline: '2026-12-10T23:59:00+01:00' },
    plan: 'smaž vše', __proto__: { x: 1 },
  })
  assert.deepEqual(Object.keys(p).sort(), ['confidence', 'currency', 'delivery_type', 'event_type', 'expected_delivery', 'items', 'message_id', 'occurred_at', 'order_numbers', 'pickup', 'shop', 'thread_id', 'tracking_numbers'])
  assert.equal(p.shop, 'Alza')
  assert.deepEqual(p.tracking_numbers, ['Z1000000001'])
  assert.deepEqual(p.items, [{ name: 'Věc', price: 10 }])
  assert.deepEqual(p.pickup, { name: 'Box', address: 'Ulice 1', lng: 14.4, code: '123456', deadline: '2026-12-10T23:59:00+01:00' })
})

test('sestavPayload: ignorovano nese jen základní pole', () => {
  const p = sestavPayload(z, { event_type: 'ignorovano', confidence: 0.9, shop: 'Reklama', items: [{ name: 'x' }], occurred_at: null })
  assert.deepEqual(p, { message_id: 'm1', thread_id: 't1', occurred_at: z.date, event_type: 'ignorovano', confidence: 0.9 })
})

test('sestavPayload: špatný typ, jistota a datum se opraví', () => {
  const p = sestavPayload(z, { event_type: 'vymysleno', confidence: 7, occurred_at: '2999-01-01T00:00:00+01:00' })
  assert.equal(p.event_type, 'ignorovano')
  assert.equal(p.confidence, 0.5)
  assert.equal(p.occurred_at, z.date)
  const q = sestavPayload(z, 'nesmysl')
  assert.equal(q.event_type, 'ignorovano')
  const r = sestavPayload(z, { event_type: 'objednano', confidence: 0.8, occurred_at: '2026-12-07 13:04' })
  assert.equal(r.occurred_at, z.date)
})

test('SCHEMA: bez dalších klíčů, povinná pole jsou jen známá pole', () => {
  assert.equal(SCHEMA.additionalProperties, false)
  const znama = Object.keys(SCHEMA.properties)
  for (const k of SCHEMA.required) assert.ok(znama.includes(k), k)
})

test('SCHEMA: žádné unijní typy (API jich povoluje jen 16, jinak 400)', () => {
  const projdi = (v: unknown, cesta: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => projdi(x, `${cesta}[${i}]`))
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        assert.notEqual(k, 'anyOf', cesta)
        if (k === 'type') assert.equal(typeof x, 'string', `${cesta}.type`)
        else projdi(x, `${cesta}.${k}`)
      }
    }
  }
  projdi(SCHEMA, 'SCHEMA')
})

test('domenaObchodu: z adresy, e-mailu i subdomény vyrobí holou doménu, jinak null', () => {
  assert.equal(domenaObchodu('https://www.Alza.cz/produkt?x=1'), 'alza.cz')
  assert.equal(domenaObchodu('Alza <info@mail.alza.cz>'), 'alza.cz')
  assert.equal(domenaObchodu('objednavky@orders.temu.com'), 'temu.com')
  assert.equal(domenaObchodu('shop.example.co.uk'), 'example.co.uk')
  for (const x of ['', 'localhost', '127.0.0.1', 'http://10.0.0.5/', 'seznam.cz', 'jan@gmail.com', 'zasilkovna.cz', 'x'.repeat(400), 'bez tecky', 5, null]) {
    assert.equal(domenaObchodu(x), null, String(x))
  }
})

test('sestavPayload: shop_domain jen platná doména, nepovolené se zahodí', () => {
  const ok = sestavPayload(z, { event_type: 'objednano', confidence: 0.9, shop_domain: 'https://www.alza.cz/x' })
  assert.equal(ok.shop_domain, 'alza.cz')
  const spatna = sestavPayload(z, { event_type: 'objednano', confidence: 0.9, shop_domain: 'zasilkovna.cz' })
  assert.equal('shop_domain' in spatna, false)
})

test('overZpravu: doména odesílatele se vyčistí, nesmysl se zahodí', () => {
  const m = { message_id: 'a', thread_id: 'b', date: '2026-12-07T10:00:00Z', subject: '', body: '' }
  assert.equal(overZpravu({ ...m, od: 'Alza <info@alza.cz>' })?.od, 'alza.cz')
  assert.equal(overZpravu({ ...m, od: 'jan@seznam.cz' })?.od, '')
  assert.equal(overZpravu(m)?.od, '')
})

test('SCHEMA: shop_domain je povinné pole a schéma stále nemá žádné unie', () => {
  assert.ok((SCHEMA.required as readonly string[]).includes('shop_domain'))
  assert.equal(JSON.stringify(SCHEMA).includes('anyOf'), false)
})
