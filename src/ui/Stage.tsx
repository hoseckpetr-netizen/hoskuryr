import type { ReactElement } from 'react'
import type { Status } from '../data/types'
import { useLogo } from '../data/logos'

// Ikony průběhu zásilky: dvoubarevné (hlavní barva --a a akcent --b), na skleněném štítku
// s odleskem. Barvy a sklo se řídí CSS (třída .stage), takže fungují ve světlém i tmavém režimu.
export type StageKind = Status | 'pripomenuti' | 'vse'

const A = { fill: 'color-mix(in srgb, var(--a) 38%, transparent)', stroke: 'none' } as const
const LA = { fill: 'none', stroke: 'var(--a)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const LB = { fill: 'none', stroke: 'var(--b)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const B = { fill: 'var(--b)', stroke: 'none' } as const

const GLYPH: Record<StageKind, ReactElement> = {
  objednano: (
    <>
      <path d="M6.2 8h13.3l-1.7 6.6H7.8z" {...A} />
      <path d="M3.5 4.5h2.1l2.2 10.2h10M6.2 8h13.3l-1.7 6.6" {...LA} />
      <circle cx="9.6" cy="19" r="1.5" {...B} />
      <circle cx="16.6" cy="19" r="1.5" {...B} />
    </>
  ),
  na_ceste: (
    <>
      <path d="M2.5 7h11v9.5h-11z" {...A} />
      <path d="M2.5 7h11v9.5h-11zM13.5 10.2h4l3 3.2v3.1h-7" {...LA} />
      <circle cx="7" cy="18.2" r="1.8" {...B} />
      <circle cx="17" cy="18.2" r="1.8" {...B} />
    </>
  ),
  dorucuje_kuryr: (
    <>
      <path d="M4 11.2 12 4l8 7.2V20H4z" {...A} />
      <path d="M4 11.2 12 4l8 7.2V20H4z" {...LA} />
      <path d="M10 20v-5.2h4V20" {...LB} />
    </>
  ),
  k_vyzvednuti: (
    <>
      <path d="M12 3 4 7v10l8 4 8-4V7z" {...A} />
      <path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10" {...LA} />
      <circle cx="18.2" cy="5.2" r="1.7" {...B} />
    </>
  ),
  vyzvednuto: (
    <>
      <circle cx="12" cy="12" r="8.6" {...A} />
      <circle cx="12" cy="12" r="8.6" {...LA} />
      <path d="M8 12.4l2.9 2.9L16.2 9.6" {...LB} />
    </>
  ),
  doruceno: (
    <>
      <circle cx="12" cy="12" r="8.6" {...A} />
      <circle cx="12" cy="12" r="8.6" {...LA} />
      <path d="M8 12.4l2.9 2.9L16.2 9.6" {...LB} />
    </>
  ),
  zruseno: (
    <>
      <circle cx="12" cy="12" r="8.6" {...A} />
      <circle cx="12" cy="12" r="8.6" {...LA} />
      <path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" {...LB} />
    </>
  ),
  vse: (
    <>
      <rect x="4" y="4.5" width="16" height="4.4" rx="1.8" {...A} />
      <rect x="4" y="10" width="16" height="4.4" rx="1.8" {...A} />
      <rect x="4" y="15.5" width="16" height="4.4" rx="1.8" {...A} />
      <path d="M4 6.7a1.8 1.8 0 0 1 1.8-1.8h12.4a1.8 1.8 0 0 1 1.8 1.8v0a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 6.7zM4 12.2A1.8 1.8 0 0 1 5.8 10.4h12.4A1.8 1.8 0 0 1 20 12.2v0a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 12.2zM4 17.7a1.8 1.8 0 0 1 1.8-1.8h12.4a1.8 1.8 0 0 1 1.8 1.8v0a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 17.7z" {...LA} />
      <circle cx="7.4" cy="6.7" r="1" {...B} />
      <circle cx="7.4" cy="12.2" r="1" {...B} />
      <circle cx="7.4" cy="17.7" r="1" {...B} />
    </>
  ),
  pripomenuti: (
    <>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" {...A} />
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" {...LA} />
      <path d="M10 20.5h4" {...LB} />
    </>
  ),
}

const TONE: Record<StageKind, string> = {
  objednano: 'ordered',
  na_ceste: 'transit',
  dorucuje_kuryr: 'transit',
  k_vyzvednuti: 'pickup',
  vyzvednuto: 'done',
  doruceno: 'done',
  zruseno: 'cancel',
  pripomenuti: 'warn',
  vse: 'ordered',
}

export const isStage = (t: string): t is StageKind => t in GLYPH

export function Stage({ kind, size = 30, urgent }: { kind: StageKind; size?: number; urgent?: boolean }) {
  return (
    <span className={`stage stage--${urgent ? 'cancel' : TONE[kind]}`} style={{ ['--sz' as string]: `${size}px` }} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">{GLYPH[kind]}</svg>
    </span>
  )
}

// Štítek obchodu: logo stažené serverem (podle domény), jinak soubor ze složky src/assets/obchody (viz README tam), jinak první písmeno názvu.
const LOGA = import.meta.glob('../assets/obchody/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const LOGO_PODLE_NAZVU = Object.entries(LOGA).map(([cesta, url]) => [norm(cesta.split('/').pop()!.replace(/\.[a-z]+$/, '')), url] as const)

const PALETY = ['ordered', 'transit', 'pickup', 'done', 'warn']

export function ShopMark({ shop, domain, size = 18 }: { shop: string; domain?: string; size?: number }) {
  const stazene = useLogo(domain)
  const n = norm(shop)
  if (!n) return null
  const logo = stazene ?? LOGO_PODLE_NAZVU.find(([f]) => f && n.includes(f))?.[1]
  const tone = PALETY[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETY.length]
  return (
    <span className={`stage shopmark${logo ? ' shopmark--logo' : ''} stage--${tone}`} style={{ ['--sz' as string]: `${size}px` }} aria-hidden="true">
      {logo ? <img src={logo} alt="" /> : <b>{shop.trim().charAt(0).toUpperCase()}</b>}
    </span>
  )
}
