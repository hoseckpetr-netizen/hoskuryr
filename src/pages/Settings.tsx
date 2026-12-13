import { useEffect, useState } from 'react'
import { Bar } from '../ui/Bar'
import { Icon } from '../ui/Icon'
import { Card } from '../ui/Parts'
import { useStore } from '../data/store'
import { useAuth } from '../data/auth'
import { supabase } from '../lib/supabase'
import { fmtDate, fmtTime } from '../data/format'
import { getVzhled, setVzhled, type Vzhled } from '../lib/theme'
import { disablePush, enablePush, pushState, sendTest, type PushState } from '../data/push'

const STALE_MS = 3_600_000

const PUSH_TEXT: Record<PushState, string> = {
  unsupported: 'Tady nejsou k dispozici. Otevři nainstalovanou aplikaci v telefonu.',
  'no-key': 'Zatím nejsou připravená (chybí veřejný klíč v nasazení).',
  denied: 'Zakázáno v prohlížeči. Povol je v nastavení stránky.',
  off: 'Vypnuto.',
  on: 'Zapnuto.',
}

interface Prefs {
  notify_enabled: boolean
  notify_pickup: boolean
  notify_deadline: boolean
  notify_courier: boolean
  deadline_hours: number
  quiet_start: string
  quiet_end: string
}
const DEFAULTS: Prefs = { notify_enabled: true, notify_pickup: true, notify_deadline: true, notify_courier: true, deadline_hours: 24, quiet_start: '21:00', quiet_end: '07:00' }
const hm = (t: string) => t.slice(0, 5)

export default function Settings() {
  const { shipments, showToast } = useStore()
  const { signOut, email } = useAuth()
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  const [push, setPush] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)

  const refreshPush = () => void pushState().then(setPush).catch(() => setPush('unsupported'))
  useEffect(refreshPush, [])

  // Poslední úspěšné čtení pošty zapisuje naplánovaná úloha do tabulky settings.
  const [lastRead, setLastRead] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    void supabase
      .from('settings')
      .select('last_mail_read_at, notify_enabled, notify_pickup, notify_deadline, notify_courier, deadline_hours, quiet_start, quiet_end')
      .maybeSingle()
      .then(({ data, error }) => {
        setLastRead(error ? undefined : (data?.last_mail_read_at ?? null))
        if (data) setPrefs({ ...data, quiet_start: hm(data.quiet_start), quiet_end: hm(data.quiet_end) })
        else setPrefs(DEFAULTS)
      })
  }, [])

  const save = async (patch: Partial<Prefs>) => {
    if (!prefs) return
    const before = prefs
    setPrefs({ ...prefs, ...patch })
    const { error } = await supabase.from('settings').update(patch).eq('id', true)
    if (error) {
      setPrefs(before)
      showToast('Nastavení se nepodařilo uložit')
    }
  }

  const togglePush = async () => {
    setBusy(true)
    try {
      if (push === 'on') await disablePush()
      else {
        const err = await enablePush()
        if (err) showToast(err)
      }
    } finally {
      setBusy(false)
      refreshPush()
    }
  }

  const test = async () => {
    setBusy(true)
    const err = await sendTest()
    setBusy(false)
    showToast(err ?? 'Zkušební upozornění odesláno')
  }

  const stale = lastRead === null || (!!lastRead && Date.now() - new Date(lastRead).getTime() > STALE_MS)
  const lastReadText =
    lastRead === undefined ? 'nelze zjistit' : lastRead === null ? 'zatím neproběhlo' : `${fmtDate(lastRead)} v ${fmtTime(lastRead)}`

  const EXPORT_KEY = 'hoskuryr-last-export'
  const [lastExport, setLastExport] = useState<string | null>(() => localStorage.getItem(EXPORT_KEY))
  const exportJson = () => {
    const now = new Date()
    // Zásilky včetně časové osy a nastavení. Žádné klíče ani přihlašovací údaje.
    const data = { exported_at: now.toISOString(), settings: prefs, shipments }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `hoskuryr-${now.toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    try {
      localStorage.setItem(EXPORT_KEY, now.toISOString())
    } catch {
      /* nevadí */
    }
    setLastExport(now.toISOString())
  }
  const exportOld = !lastExport || Date.now() - new Date(lastExport).getTime() > 30 * 24 * 3_600_000

  return (
    <>
      <Bar title="Nastavení" />
      {prefs && (
        <>
          <Card title="Upozornění" icon="bell" count="Europe/Prague">
            <div className="srow">
              <span>
                Upozornění v tomto telefonu
                <br />
                <span className="muted">{PUSH_TEXT[push ?? 'unsupported']}</span>
              </span>
              {(push === 'on' || push === 'off') && (
                <button className="btn btn--ghost" disabled={busy} onClick={() => void togglePush()}>
                  {push === 'on' ? 'Vypnout' : 'Zapnout'}
                </button>
              )}
            </div>
            <Toggle label="Upozornění zapnutá" v={prefs.notify_enabled} set={(v) => void save({ notify_enabled: v })} />
            <Toggle label="Nový balík k vyzvednutí" v={prefs.notify_pickup && prefs.notify_enabled} set={(v) => void save({ notify_pickup: v })} off={!prefs.notify_enabled} />
            <Toggle label="Blíží se konec lhůty" v={prefs.notify_deadline && prefs.notify_enabled} set={(v) => void save({ notify_deadline: v })} off={!prefs.notify_enabled} />
            <label className={`srow${prefs.notify_enabled && prefs.notify_deadline ? '' : ' is-off'}`}>
              <span>Upozornit předem</span>
              <select value={prefs.deadline_hours} disabled={!prefs.notify_enabled || !prefs.notify_deadline} onChange={(e) => void save({ deadline_hours: Number(e.target.value) })}>
                <option value={48}>48 hodin</option>
                <option value={24}>24 hodin</option>
                <option value={6}>6 hodin</option>
              </select>
            </label>
            <Toggle label="Kurýr doručuje dnes" v={prefs.notify_courier && prefs.notify_enabled} set={(v) => void save({ notify_courier: v })} off={!prefs.notify_enabled} />
            <div className="srow">
              <span>
                Tichý čas
                <br />
                <span className="muted">Pošle se po jeho skončení</span>
              </span>
              <span className="srow__pair">
                <input type="time" aria-label="Tichý čas od" value={prefs.quiet_start} onChange={(e) => e.target.value && void save({ quiet_start: e.target.value })} />
                –
                <input type="time" aria-label="Tichý čas do" value={prefs.quiet_end} onChange={(e) => e.target.value && void save({ quiet_end: e.target.value })} />
              </span>
            </div>
          </Card>
        </>
      )}

      <Card title="Vzhled" icon="gear">
        <Vzhledy />
      </Card>

      <Card title="Pošta, data a účet" icon="gear">
        <div className="srow">
          <span>Poslední čtení pošty</span>
          <b>{lastReadText}</b>
        </div>
        {stale && (
          <div className="warn">
            <Icon name="alert" size={16} />
            {lastRead === null ? 'Pošta se zatím nečetla.' : 'Poslední čtení je starší než hodinu.'}
          </div>
        )}
        <div className="srow"><span>Zkušební upozornění</span><button className="btn btn--ghost" disabled={busy || push !== 'on'} onClick={() => void test()}>Odeslat</button></div>
        <div className="srow">
          <span>
            Export všech dat (JSON)
            <br />
            <span className="muted">{lastExport ? `Naposledy ${fmtDate(lastExport)}` : 'Zatím nestaženo'}</span>
          </span>
          <button className="btn btn--ghost" onClick={() => { exportJson(); showToast('Export stažen') }}><Icon name="download" size={18} />Exportovat</button>
        </div>
        {exportOld && (
          <div className="warn">
            <Icon name="alert" size={16} />
            Zálohu si stáhni aspoň jednou za měsíc. Bezplatná databáze se sama nezálohuje.
          </div>
        )}
        <div className="srow"><span>Verze aplikace</span><span className="muted">{fmtDate(__BUILD__)} v {fmtTime(__BUILD__)}</span></div>
        <div className="srow"><span>Přihlášen jako<br /><span className="muted">{email}</span></span><button className="btn btn--ghost" onClick={() => void signOut()}>Odhlásit</button></div>
      </Card>
    </>
  )
}

function Toggle({ label, v, set, off }: { label: string; v: boolean; set: (v: boolean) => void; off?: boolean }) {
  return (
    <label className={`srow${off ? ' is-off' : ''}`}>
      <span>{label}</span>
      <input type="checkbox" role="switch" className="switch" checked={v} disabled={off} onChange={(e) => set(e.target.checked)} />
    </label>
  )
}

const VZHLEDY: { v: Vzhled; text: string }[] = [
  { v: 'auto', text: 'Podle zařízení' },
  { v: 'svetly', text: 'Světlý' },
  { v: 'tmavy', text: 'Tmavý' },
]

function Vzhledy() {
  const [cur, setCur] = useState<Vzhled>(getVzhled)
  return (
    <div className="seg seg--3" role="radiogroup" aria-label="Vzhled aplikace">
      {VZHLEDY.map((x) => (
        <button key={x.v} role="radio" aria-checked={cur === x.v} className={cur === x.v ? 'is-on' : ''} onClick={() => { setVzhled(x.v); setCur(x.v) }}>
          {x.text}
        </button>
      ))}
    </div>
  )
}
