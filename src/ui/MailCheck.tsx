import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { supabase } from '../lib/supabase'
import { fmtDate, fmtTime } from '../data/format'

const STALE_MS = 3_600_000

/** Okno s informací o čtení pošty. Pošta se čte sama, ruční spuštění není potřeba. */
export function MailCheck({ onClose }: { onClose: () => void }) {
  const [last, setLast] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    void supabase
      .from('settings')
      .select('last_mail_read_at')
      .maybeSingle()
      .then(({ data, error }) => setLast(error ? undefined : (data?.last_mail_read_at ?? null)))
  }, [])
  const stale = last === null || (!!last && Date.now() - new Date(last).getTime() > STALE_MS)
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Kontrola pošty" onClick={onClose}>
      <div className="sheet__box" onClick={(e) => e.stopPropagation()}>
        <header className="sheet__head">
          <h2>Kontrola pošty</h2>
          <button className="top__btn" onClick={onClose} aria-label="Zavřít">
            <Icon name="close" size={22} />
          </button>
        </header>
        <div className="srow">
          <span>Poslední úspěšné čtení</span>
          <b>{last === undefined ? 'nelze zjistit' : last === null ? 'zatím neproběhlo' : `${fmtDate(last)} v ${fmtTime(last)}`}</b>
        </div>
        {stale && (
          <div className="warn">
            <Icon name="alert" size={16} />
            {last === null ? 'Pošta se zatím nečetla.' : 'Poslední čtení je starší než hodinu.'}
          </div>
        )}
        <p className="hint">Pošta se čte automaticky každou minutu, nové e-maily se v aplikaci objeví zhruba do dvou minut.</p>
      </div>
    </div>
  )
}
