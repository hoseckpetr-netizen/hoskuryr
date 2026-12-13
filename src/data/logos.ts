import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'

// Loga obchodů stažená serverem (tabulka shop_logos). Čtou se jednou za spuštění aplikace,
// pro offline se uloží kopie do telefonu. Obrázek se vkládá jen jako <img src="data:...">, nikdy jako HTML.
const KEY = 'hk-loga'
type Loga = Record<string, string>

const MIME = ['image/png', 'image/x-icon', 'image/jpeg', 'image/gif', 'image/webp']
let loga: Loga = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
})()
let nacteno = false
const posluchaci = new Set<() => void>()

async function nacti() {
  if (nacteno) return
  nacteno = true
  const { data, error } = await supabase.from('shop_logos').select('domain, mime, data').eq('ok', true)
  if (error || !data) {
    nacteno = false // příště to zkusíme znovu
    return
  }
  const nove: Loga = {}
  for (const r of data as { domain: string; mime: string; data: string }[]) {
    if (MIME.includes(r.mime) && /^[A-Za-z0-9+/=]+$/.test(r.data)) nove[r.domain] = `data:${r.mime};base64,${r.data}`
  }
  loga = nove
  try {
    localStorage.setItem(KEY, JSON.stringify(nove))
  } catch {
    /* plné úložiště: jen se nezapamatuje */
  }
  posluchaci.forEach((f) => f())
}

/** Vrací logo obchodu podle domény (data URL), nebo undefined. */
export function useLogo(domain?: string): string | undefined {
  useEffect(() => {
    void nacti()
  }, [])
  const snimek = useSyncExternalStore(
    (f) => {
      posluchaci.add(f)
      return () => posluchaci.delete(f)
    },
    () => loga,
  )
  return domain ? snimek[domain] : undefined
}
