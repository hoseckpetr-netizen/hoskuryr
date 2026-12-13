import { useEffect, useState } from 'react'
import { Bar } from '../ui/Bar'
import { Icon } from '../ui/Icon'
import { Card } from '../ui/Parts'
import { useStore } from '../data/store'
import { useAuth } from '../data/auth'
import { supabase } from '../lib/supabase'
import { fmtDate, fmtTime } from '../data/format'

// Oznámení a tichý čas se zatím jen zobrazují (ukládání přijde ve fázi 4).
const DAY_MS = 24 * 3_600_000

export default function Settings() {
  const { shipments, showToast } = useStore()
  const { signOut, email } = useAuth()
  const [all, setAll] = useState(true)
  const [pickup, setPickup] = useState(true)
  const [deadline, setDeadline] = useState(true)
  const [courier, setCourier] = useState(true)
  const [hours, setHours] = useState('24')
  // Poslední úspěšné čtení pošty zapisuje naplánovaná úloha do tabulky settings.
  const [lastRead, setLastRead] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    void supabase
      .from('settings')
      .select('last_mail_read_at')
      .maybeSingle()
      .then(({ data, error }) => setLastRead(error ? undefined : (data?.last_mail_read_at ?? null)))
  }, [])
  const stale = lastRead === null || (!!lastRead && Date.now() - new Date(lastRead).getTime() > DAY_MS)
  const lastReadText =
    lastRead === undefined ? 'nelze zjistit' : lastRead === null ? 'zatím neproběhlo' : `${fmtDate(lastRead)} v ${fmtTime(lastRead)}`

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), shipments }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'hoskuryr-export.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <Bar title="Nastavení" />
      <p className="hint">Upozornění a tichý čas se zatím jen zobrazují a neukládají (fáze 4). Export a odhlášení fungují.</p>

      <Card title="Upozornění" icon="bell">
        <Toggle label="Upozornění zapnutá" v={all} set={setAll} />
        <Toggle label="Nový balík k vyzvednutí" v={pickup && all} set={setPickup} off={!all} />
        <Toggle label="Blíží se konec lhůty" v={deadline && all} set={setDeadline} off={!all} />
        <label className={`srow${!all ? ' is-off' : ''}`}>
          <span>Upozornit předem</span>
          <select value={hours} onChange={(e) => setHours(e.target.value)} disabled={!all || !deadline}>
            <option value="48">48 hodin</option>
            <option value="24">24 hodin</option>
            <option value="6">6 hodin</option>
          </select>
        </label>
        <Toggle label="Kurýr doručuje dnes" v={courier && all} set={setCourier} off={!all} />
      </Card>

      <Card title="Tichý čas" icon="clock" count="Europe/Prague">
        <div className="srow"><span>Od</span><input type="time" defaultValue="21:00" /></div>
        <div className="srow"><span>Do</span><input type="time" defaultValue="07:00" /></div>
      </Card>

      <Card title="Čtení pošty" icon="mail">
        <div className="srow">
          <span>Poslední úspěšné čtení</span>
          <b>{lastReadText}</b>
        </div>
        {stale && (
          <div className="warn">
            <Icon name="alert" size={16} />
            {lastRead === null ? 'Pošta se zatím nečetla.' : 'Poslední čtení je starší než 24 hodin.'}
          </div>
        )}
      </Card>

      <Card title="Data a účet" icon="gear">
        <div className="srow"><span>Zkušební upozornění</span><button className="btn btn--ghost" disabled>Odeslat</button></div>
        <div className="srow"><span>Export všech dat (JSON)</span><button className="btn btn--ghost" onClick={() => { exportJson(); showToast('Export stažen') }}><Icon name="download" size={18} />Exportovat</button></div>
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
