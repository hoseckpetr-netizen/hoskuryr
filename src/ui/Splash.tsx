import { useEffect, useState } from 'react'

const base = import.meta.env.BASE_URL

/** Úvodní animace při startu (jednou za spuštění aplikace). */
export function Splash() {
  const [hide, setHide] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = window.setTimeout(() => setHide(true), reduced ? 600 : 2300)
    const t2 = window.setTimeout(() => setGone(true), reduced ? 800 : 2600)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [])

  if (gone) return null
  return (
    <div className={`splash${hide ? ' splash--hide' : ''}`} role="presentation">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet={`${base}animace/hoskuryr-uvod-tmavy.svg`} />
        <img src={`${base}animace/hoskuryr-uvod-svetly.svg`} alt="Hoškurýr" width={220} height={238} />
      </picture>
    </div>
  )
}

/** Animace při čekání. */
export function Loading({ label = 'Načítám…' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <img src={`${base}animace/hoskuryr-nacitani.svg`} alt="" width={96} height={96} />
      <span>{label}</span>
    </div>
  )
}
