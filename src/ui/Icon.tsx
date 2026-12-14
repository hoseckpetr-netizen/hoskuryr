import type { ReactElement } from 'react'

// Vlastní duotónové ikony: průhledná tiffany výplň (--ic-fill), linka v barvě textu
// a drobný zlatý akcent (--ic-gold). Barvy se mění přes CSS, ve světlém i tmavém režimu.
const P = { fill: 'var(--ic-fill)', stroke: 'none' } as const
const L = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const G = { fill: 'var(--ic-gold)', stroke: 'none' } as const

const ICONS = {
  parcel: (
    <>
      <path d="M12 3 4 7v10l8 4 8-4V7z" {...P} />
      <path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10" {...L} />
      <circle cx="17" cy="5.5" r="1.4" {...G} />
    </>
  ),
  box: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" {...P} />
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" {...L} />
      <path d="M3.5 11h17M10 14.5h4" {...L} />
      <circle cx="18" cy="8" r="1.1" {...G} />
    </>
  ),
  post: (
    <>
      <path d="M3.5 10 12 4l8.5 6v9h-17z" {...P} />
      <path d="M3.5 10 12 4l8.5 6M5.5 10v9h13v-9M9.5 19v-5h5v5" {...L} />
      <circle cx="12" cy="8" r="1.1" {...G} />
    </>
  ),
  shop: (
    <>
      <path d="M4 9.5 5.5 4h13L20 9.5z" {...P} />
      <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12.5V20h13v-7.5M10 20v-4h4v4" {...L} />
    </>
  ),
  truck: (
    <>
      <path d="M2.5 6.5h11v10h-11z" {...P} />
      <path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3v3.5h-7M7 19a1.8 1.8 0 1 0 0-.01M17 19a1.8 1.8 0 1 0 0-.01" {...L} />
      <circle cx="7" cy="9.5" r="1" {...G} />
    </>
  ),
  cart: (
    <>
      <path d="M6 8h14l-1.7 7H7.5z" {...P} />
      <path d="M3 4h2.5l2 11h10.5M6 8h14l-1.7 7M9.5 19.5a1 1 0 1 0 0-.01M16.5 19.5a1 1 0 1 0 0-.01" {...L} />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z" {...P} />
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z" {...L} />
      <circle cx="12" cy="10" r="2.2" {...G} />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" {...P} />
      <circle cx="12" cy="12" r="8.5" {...L} />
      <path d="M12 7.5V12l3 2" {...L} />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" {...P} />
      <circle cx="12" cy="12" r="8.5" {...L} />
      <path d="m8 12.3 2.8 2.8L16.2 9.5" {...L} />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" {...P} />
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" {...L} />
      <path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" {...L} />
    </>
  ),
  nav: (
    <>
      <path d="m20 4-6.5 16-2.8-7.2L3.5 10z" {...P} />
      <path d="m20 4-6.5 16-2.8-7.2L3.5 10z" {...L} />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" {...P} />
      <circle cx="10.5" cy="10.5" r="6.5" {...L} />
      <path d="m15.5 15.5 5 5" {...L} />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" {...L} strokeWidth={2.2} />,
  archive: (
    <>
      <rect x="3.5" y="4" width="17" height="5" rx="1.5" {...P} />
      <path d="M5 9v9.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V9M3.5 5.5A1.5 1.5 0 0 1 5 4h14a1.5 1.5 0 0 1 1.5 1.5V9h-17zM10 13h4" {...L} />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" {...P} />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" {...L} />
      <circle cx="12" cy="12" r="3" {...L} />
    </>
  ),
  phone: (
    <>
      <path d="M5 4.5h4l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v4A1.5 1.5 0 0 1 18 20.5 14.5 14.5 0 0 1 3.5 6 1.5 1.5 0 0 1 5 4.5z" {...P} />
      <path d="M5 4.5h4l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v4A1.5 1.5 0 0 1 18 20.5 14.5 14.5 0 0 1 3.5 6 1.5 1.5 0 0 1 5 4.5z" {...L} />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 2.8 19.5h18.4z" {...P} />
      <path d="M12 4 2.8 19.5h18.4zM12 10v4.3M12 16.9v.1" {...L} />
    </>
  ),
  back: <path d="M15 5 8 12l7 7" {...L} strokeWidth={2} />,
  close: <path d="M6 6l12 12M18 6 6 18" {...L} strokeWidth={2} />,
  chevron: <path d="m9 6 6 6-6 6" {...L} />,
  down: <path d="m6 9 6 6 6-6" {...L} />,
  edit: (
    <>
      <path d="m4 20 1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" {...P} />
      <path d="m4 20 1-4L16.5 4.5a2 2 0 0 1 3 3L8 19zM14.5 6.5l3 3" {...L} />
    </>
  ),
  trash: (
    <>
      <path d="M6 7.5 7 20h10l1-12.5z" {...P} />
      <path d="M4 7h16M9 7V4.5h6V7M6 7.5 7 20h10l1-12.5M10 11v5M14 11v5" {...L} />
    </>
  ),
  merge: (
    <>
      <path d="M6 4v5a6 6 0 0 0 6 6h6M18 4v5a6 6 0 0 1-6 6M12 15v5" {...L} />
      <circle cx="12" cy="20" r="1.2" {...G} />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" {...P} />
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" {...L} />
      <path d="m4 8 8 5.5L20 8" {...L} />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" {...P} />
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" {...L} />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...P} />
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...L} />
      <circle cx="12" cy="12" r="2.6" {...G} />
    </>
  ),
  theme: (
    <>
      <circle cx="12" cy="12" r="8" {...P} />
      <circle cx="12" cy="12" r="8" {...L} />
      <path d="M12 4a8 8 0 0 0 0 16z" {...G} />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.6" {...P} />
      <circle cx="12" cy="8.5" r="3.6" {...L} />
      <path d="M5 20c0-3.9 3.1-6.3 7-6.3s7 2.4 7 6.3" {...L} />
      <circle cx="18.3" cy="5.2" r="1.2" {...G} />
    </>
  ),
  data: (
    <>
      <path d="M5 6.5c0-1.5 3.1-2.8 7-2.8s7 1.3 7 2.8v11c0 1.5-3.1 2.8-7 2.8s-7-1.3-7-2.8z" {...P} />
      <path d="M5 6.5c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8-3.1-2.8-7-2.8-7 1.3-7 2.8zM5 6.5v11c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-11M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8" {...L} />
      <circle cx="16.5" cy="17.3" r="1" {...G} />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14" {...L} />
    </>
  ),
} satisfies Record<string, ReactElement>

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={`ic ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  )
}
