// Hoškurýr: skript pro Gmail (Google Apps Script).
// Každou minutu najde v Gmailu nové zprávy se štítkem zásilek a pošle je funkci precti-email v Supabase.
// Nic v Gmailu nemění: nemaže, neodesílá ani neoznačuje (čte jen přes oprávnění gmail.readonly).
// Dvě hodnoty (heslo a název štítku) se NEPÍŠÍ SEM, ale do „Vlastností skriptu“ (viz docs/GMAIL-SKRIPT.md).

const FUNKCE = 'https://cmpurktpixsxwmxflhlh.supabase.co/functions/v1/precti-email'
const DAVKA = 5            // nejvýše tolik nových zpráv za jedno spuštění
const MAX_POKUSU = 3       // po třech neúspěších se zpráva vzdá (aby se za ni neplatilo pořád dokola)
const PAMET = 400          // kolik posledních zpracovaných zpráv si skript pamatuje
const TEP_MINUT = 15       // jak často dát vědět, že čtení běží, i když nic nepřišlo

function nastaveni_() {
  const p = PropertiesService.getScriptProperties()
  const heslo = p.getProperty('HESLO')
  const stitek = p.getProperty('STITEK')
  if (!heslo || !stitek) throw new Error('Chybí vlastnosti skriptu HESLO a STITEK (Nastavení projektu → Vlastnosti skriptu).')
  return { p, heslo, stitek }
}

function odesli_(heslo, zpravy) {
  const r = UrlFetchApp.fetch(FUNKCE, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-ingest-secret': heslo },
    payload: JSON.stringify({ messages: zpravy }),
    muteHttpExceptions: true,
  })
  if (r.getResponseCode() !== 200) throw new Error('Funkce odpověděla ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText()).results
}

// Z odesílatele pošle jen doménu (např. „Alza <info@alza.cz>“ -> „alza.cz“), ne celou adresu.
function domena_(od) {
  const m = /@([A-Za-z0-9.-]+)/.exec(od || '')
  return m ? m[1].toLowerCase() : ''
}

function text_(m) {
  const t = m.getPlainBody()
  if (t && t.trim()) return t
  return m.getBody().replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
}

// Hlavní funkce: spouští ji časovač.
function zkontrolujPostu() {
  const { p, heslo, stitek } = nastaveni_()
  const hotovo = (p.getProperty('HOTOVO') || '').split(',').filter(Boolean)
  const pokusy = JSON.parse(p.getProperty('POKUSY') || '{}')
  const znamo = new Set(hotovo)

  const vlakna = GmailApp.search('label:' + stitek.replace(/\s+/g, '-') + ' newer_than:2d', 0, 30)
  const nove = []
  for (const v of vlakna) {
    for (const m of v.getMessages()) {
      if (!znamo.has(m.getId())) nove.push({ m, vlakno: v.getId() })
    }
  }
  const davka = nove.slice(0, DAVKA)

  if (davka.length === 0) {
    const ted = Date.now()
    if (ted - Number(p.getProperty('TEP') || 0) > TEP_MINUT * 60000) {
      odesli_(heslo, [])
      p.setProperty('TEP', String(ted))
    }
    return
  }

  const zpravy = davka.map(({ m, vlakno }) => ({
    message_id: m.getId(), thread_id: vlakno, date: m.getDate().toISOString(),
    subject: m.getSubject() || '', body: text_(m), od: domena_(m.getFrom()),
  }))
  const vysledky = odesli_(heslo, zpravy)
  p.setProperty('TEP', String(Date.now()))

  for (const v of vysledky) {
    if (v.result === 'error') {
      pokusy[v.message_id] = (pokusy[v.message_id] || 0) + 1
      Logger.log('Chyba u zprávy ' + v.message_id + ' (pokus ' + pokusy[v.message_id] + '): ' + v.error)
      if (pokusy[v.message_id] < MAX_POKUSU) continue
    }
    delete pokusy[v.message_id]
    hotovo.push(v.message_id)
  }
  p.setProperty('HOTOVO', hotovo.slice(-PAMET).join(','))
  p.setProperty('POKUSY', JSON.stringify(pokusy))
  Logger.log('Zpracováno: ' + vysledky.map((v) => v.result).join(', '))
}

// Jednorázově: ruční zkouška. Ukáže, co by se poslo, a pošle první dávku.
function zkouska() {
  zkontrolujPostu()
  Logger.log('Hotovo. Výsledek je v protokolu výše.')
}

// Jednorázově: nastaví spouštění každou minutu (starý časovač smaže).
function nastavSpousteni() {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'zkontrolujPostu') ScriptApp.deleteTrigger(t)
  }
  ScriptApp.newTrigger('zkontrolujPostu').timeBased().everyMinutes(1).create()
  Logger.log('Časovač nastaven: každou minutu.')
}

// Jednorázově: vypne časovač (třeba před návratem ke staré úloze).
function vypniSpousteni() {
  for (const t of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(t)
  Logger.log('Časovač vypnut.')
}
