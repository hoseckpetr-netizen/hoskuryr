import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { Stage } from './Stage'
import { STATUS_LABEL, type DeliveryType, type Shipment, type Status } from '../data/types'
import { daysUntil, fmtDate, isOverdue } from '../data/format'

export const placeIcon = (t: DeliveryType): IconName =>
  t === 'box' ? 'box' : t === 'prodejna' ? 'shop' : t === 'kuryr' ? 'truck' : 'post'

export const statusIcon = (s: Status): IconName =>
  s === 'k_vyzvednuti' ? 'box' : s === 'na_ceste' ? 'truck' : s === 'dorucuje_kuryr' ? 'truck' : s === 'objednano' ? 'cart' : s === 'zruseno' ? 'close' : 'check'

export const statusTone = (s: Status) =>
  s === 'k_vyzvednuti' ? 'pickup' : s === 'na_ceste' || s === 'dorucuje_kuryr' ? 'transit' : 'ordered'

export function StatusChip({ status, overdue }: { status: Status; overdue?: boolean }) {
  const tone = overdue ? 'urgent' : statusTone(status)
  return (
    <span className={`chip-status chip-status--${tone}`}>
      {overdue ? <Icon name="alert" size={14} /> : <Stage kind={status} size={18} />}
      {overdue ? 'Po lhůtě' : STATUS_LABEL[status]}
    </span>
  )
}

/** Kruhový odpočet: počet dní do lhůty, červeně při 2 dnech a méně. */
export function DeadlineRing({ deadline }: { deadline: string }) {
  const over = isOverdue(deadline)
  const days = Math.max(0, daysUntil(deadline))
  const urgent = over || days <= 2
  const R = 10
  const C = 2 * Math.PI * R
  const frac = over ? 1 : Math.min(days, 7) / 7
  return (
    <span className={`ring${urgent ? ' ring--urgent' : ''}`} title={over ? 'Po lhůtě' : `Zbývá dní: ${days}`}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r={R} className="ring__bg" />
        <circle cx="13" cy="13" r={R} className="ring__fg" strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 13 13)" />
      </svg>
      <span className="ring__n">{over ? '!' : days}</span>
      <span className="sr-only">{over ? 'Po lhůtě' : `zbývá dní: ${days}`}</span>
    </span>
  )
}

export function Card({ title, icon, count, tone, tile, children }: { title: string; icon?: IconName; count?: string; tone?: string; tile?: boolean; children: ReactNode }) {
  return (
    <section className={`card${tone ? ` card--${tone}` : ''}`}>
      <header className="card__head">
        <h2>
          {icon && (tile ? <span className="stage stage--ordered" style={{ ['--sz' as string]: '24px' }}><Icon name={icon} size={15} /></span> : <Icon name={icon} size={16} />)}
          {title}
        </h2>
        {count && <span className="card__count">{count}</span>}
      </header>
      {children}
    </section>
  )
}

export const deadlineText = (s: Shipment) => (s.pickup_deadline ? `do ${fmtDate(s.pickup_deadline)}` : '')
