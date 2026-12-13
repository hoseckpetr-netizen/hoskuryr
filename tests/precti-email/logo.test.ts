// Testy stahování loga bez sítě (stahování se nahradí vlastní funkcí): node --test tests/precti-email/
import test from 'node:test'
import assert from 'node:assert/strict'
import { bezpecnaAdresa, najdiIkony, rozpoznejObrazek, ziskejLogo } from '../../supabase/functions/precti-email/logo.ts'

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(100).fill(7)])

test('bezpecnaAdresa: jen https, veřejný název, bez portu a přihlášení', () => {
  assert.equal(bezpecnaAdresa(new URL('https://alza.cz/favicon.ico')), true)
  for (const u of ['http://alza.cz/', 'https://127.0.0.1/', 'https://10.0.0.1/x', 'https://localhost/', 'https://alza.cz:8443/', 'https://u:p@alza.cz/', 'https://intranet.local/', 'https://[::1]/', 'ftp://alza.cz/']) {
    assert.equal(bezpecnaAdresa(new URL(u)), false, u)
  }
})

test('rozpoznejObrazek: podle obsahu, SVG a HTML se odmítne', () => {
  assert.equal(rozpoznejObrazek(PNG), 'image/png')
  assert.equal(rozpoznejObrazek(new Uint8Array([0, 0, 1, 0, 1])), 'image/x-icon')
  assert.equal(rozpoznejObrazek(new TextEncoder().encode('<svg xmlns=')), null)
  assert.equal(rozpoznejObrazek(new TextEncoder().encode('<html>')), null)
})

test('najdiIkony: apple-touch-icon první, SVG a cizí schémata se přeskočí', () => {
  const html = `<link rel="icon" href="/f.ico"><link rel="apple-touch-icon" href="/a.png"><link rel="icon" href="/x.svg">
    <link rel="icon" href="javascript:alert(1)"><link rel="icon" href="http://evil.test/x.png"><link rel="shortcut icon" href="//cdn.alza.cz/s.ico">`
  assert.deepEqual(najdiIkony(html, new URL('https://alza.cz/')), ['https://alza.cz/a.png', 'https://alza.cz/f.ico', 'https://cdn.alza.cz/s.ico'])
})

test('ziskejLogo: najde ikonu přes HTML, zvládne přesměrování a nikdy nejde na interní adresu', async () => {
  const volano: string[] = []
  const stahni = async (url: string) => {
    volano.push(url)
    if (url === 'https://alza.cz/') return new Response('<link rel="icon" href="/i.png">', { headers: { 'content-type': 'text/html' } })
    if (url === 'https://alza.cz/i.png') return new Response(null, { status: 302, headers: { location: 'https://cdn.alza.cz/i.png' } })
    if (url === 'https://cdn.alza.cz/i.png') return new Response(PNG, { headers: { 'content-type': 'application/octet-stream' } })
    return new Response('', { status: 404 })
  }
  const r = await ziskejLogo('www.alza.cz', stahni)
  assert.equal(r?.mime, 'image/png')
  assert.ok(r && r.data.length > 20)

  const zle: string[] = []
  const presmerujNaInterni = async (url: string) => {
    zle.push(url)
    return new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/secret' } })
  }
  assert.equal(await ziskejLogo('evil.example', presmerujNaInterni), null)
  assert.ok(zle.every((u) => !u.includes('127.0.0.1')))
})

test('ziskejLogo: nesmyslná doména ani dopravce se nestahuje', async () => {
  let volano = 0
  const stahni = async () => { volano++; return new Response('') }
  assert.equal(await ziskejLogo('127.0.0.1', stahni), null)
  assert.equal(await ziskejLogo('zasilkovna.cz', stahni), null)
  assert.equal(volano, 0)
})
