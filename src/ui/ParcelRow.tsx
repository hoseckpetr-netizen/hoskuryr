import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { DeadlineRing, placeIcon } from './Parts'
import type { Shipment } from '../data/types'
import { fmtDate, isOverdue, isToday, itemsSummary, spaceCode } from '../data/format'

interface Props {
  s: Shipment
  onDone?: (s: Shipment) => void
}

export function ParcelRow({ s, onDone }: Props) {
  const nav = useNavigate()
  const overdue = s.status === 'k_vyzvednuti' && isOverdue(s.pickup_deadline)
  const courier = s.delivery_type === 'kuryr'
  const today = courier && s.status === 'dorucuje_kuryr' && isToday(s.expected_delivery)

  const place = courier ? 'Kurýr domů' : s.pickup_name || 'Místo zatím neznámé'
  const when =
    s.status === 'k_vyzvednuti' && s.pickup_deadline
      ? `do ${fmtDate(s.pickup_deadline)}`
      : s.expected_delivery
        ? today
          ? 'dnes'
          : `cca ${fmtDate(s.expected_delivery)}`
        : s.status === 'objednano'
          ? 'čeká'
          : ''

  return (
    <div className="row">
      <button className="row__main" onClick={() => nav(`/zasilka/${s.id}`)}>
        <Icon name={placeIcon(s.delivery_type)} size={22} className="row__ic" />
        <span className="row__text">
          <span className="row__l1">
            <b>{s.shop}</b> · {itemsSummary(s.items)}
          </span>
          <span className="row__l2">
            {today ? (
              <span className="tag tag--transit">Dnes doručí kurýr</span>
            ) : courier ? (
              <span className="tag">Kurýr domů</span>
            ) : null}
            {overdue && <span className="tag tag--urgent">Po lhůtě</span>}
            {s.needs_review && <span className="tag tag--review">Zkontrolovat</span>}
            <span className="row__place">
              {courier ? s.carrier : `${s.carrier} · ${place}`}
            </span>
          </span>
        </span>
        <span className="row__side">
          {s.status === 'k_vyzvednuti' && s.pickup_code && <span className="code">{spaceCode(s.pickup_code)}</span>}
          <span className={`row__when${overdue ? ' is-urgent' : ''}`}>{when}</span>
        </span>
        {s.status === 'k_vyzvednuti' && s.pickup_deadline && <DeadlineRing deadline={s.pickup_deadline} />}
      </button>
      {today && s.courier_phone && (
        <a className="row__call" href={`tel:${s.courier_phone.replace(/\s/g, '')}`} aria-label={`Zavolat kurýrovi ${s.courier_phone}`}>
          <Icon name="phone" size={20} />
        </a>
      )}
      {s.status === 'k_vyzvednuti' && onDone && (
        <button className="row__done" onClick={() => onDone(s)} aria-label={`Vyzvednuto: ${s.shop}`}>
          <Icon name="check" size={26} />
        </button>
      )}
    </div>
  )
}
