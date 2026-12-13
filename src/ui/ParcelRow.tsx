import { useRef, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { DeadlineRing } from './Parts'
import { ShopMark, Stage } from './Stage'
import { STATUS_LABEL, type Shipment } from '../data/types'
import { canNavigate, fmtDate, isOverdue, isStale, isToday, itemsSummary, mapsLink, spaceCode } from '../data/format'

interface Props {
  s: Shipment
  onDone?: (s: Shipment) => void | Promise<void>
  onArchive?: (s: Shipment) => void | Promise<void>
}

const SWIPE_MIN = 8 // od kolika pixelů se tah bere jako přejetí
const SWIPE_GO = 90 // kolik pixelů stačí k provedení akce

export function ParcelRow({ s, onDone, onArchive }: Props) {
  const nav = useNavigate()
  const [dx, setDx] = useState(0)
  const dxRef = useRef(0) // poslední hodnota tahu; stav se po puštění prstu nemusí stihnout překreslit
  const shift = (v: number) => {
    dxRef.current = v
    setDx(v)
  }
  const [leaving, setLeaving] = useState(false)
  const drag = useRef<{ x: number; y: number; on: boolean } | null>(null)
  const moved = useRef(false)
  const stale = isStale(s)
  const canDone = s.status === 'k_vyzvednuti' && !!onDone
  const canNav = s.status === 'k_vyzvednuti' && canNavigate(s)

  // Řádek odjede, ostatní se posunou a až potom se akce provede. Když selže, řádek se vrátí.
  const finish = async (fn?: (s: Shipment) => void | Promise<void>) => {
    if (!fn) return
    setLeaving(true)
    await new Promise((r) => setTimeout(r, 200))
    try {
      await fn(s)
    } finally {
      setLeaving(false)
      shift(0)
    }
  }

  const down = (e: PointerEvent) => {
    if (!canDone && !canNav) return
    drag.current = { x: e.clientX, y: e.clientY, on: false }
    moved.current = false
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const ddx = e.clientX - d.x
    const ddy = e.clientY - d.y
    if (!d.on) {
      if (Math.abs(ddy) > 12 && Math.abs(ddy) > Math.abs(ddx) * 1.5) {
        drag.current = null // je to posouvání stránky
        return
      }
      // Palec jede po oblouku, proto stačí, když je tah převážně vodorovný.
      if (Math.abs(ddx) < SWIPE_MIN || Math.abs(ddx) < Math.abs(ddy) / 1.5) return
      d.on = true
      moved.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const allowed = ddx > 0 ? canDone : canNav
    shift(allowed ? Math.max(-140, Math.min(140, ddx)) : 0)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    const v = dxRef.current
    if (v >= SWIPE_GO && canDone) void finish(onDone)
    else if (v <= -SWIPE_GO && canNav) {
      window.open(mapsLink(s), '_blank', 'noopener')
      shift(0)
    } else shift(0)
  }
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
    <div className={`swipe${leaving ? ' is-leaving' : ''}`}>
      <div className="swipe__in">
        {dx !== 0 && (
          <div className={`swipe__bg ${dx > 0 ? 'swipe__bg--done' : 'swipe__bg--nav'}`} aria-hidden="true">
            {dx > 0 ? (
              <>
                <Icon name="check" size={24} /> Vyzvednuto
              </>
            ) : (
              <>
                Navigovat <Icon name="pin" size={24} />
              </>
            )}
          </div>
        )}
    <div
      className={`row${dx === 0 ? ' is-settled' : ''}`}
      style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => { drag.current = null; shift(0) }}
      onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false } }}
    >
      <button className="row__main" onClick={() => nav(`/zasilka/${s.id}`)}>
        <Stage kind={s.status} size={34} urgent={overdue} />
        <span className="row__text">
          <span className="row__l1">
            <ShopMark shop={s.shop} domain={s.shop_domain} /><b>{s.shop}</b> · {itemsSummary(s.items)}
          </span>
          <span className="row__l2">
            <span className="tag">{today ? 'Dnes doručí kurýr' : STATUS_LABEL[s.status]}</span>
            {courier && !today && <span className="tag">Kurýr domů</span>}
            {overdue && <span className="tag tag--urgent">Po lhůtě</span>}
            {s.needs_review && <span className="tag tag--review">Zkontrolovat</span>}
            {stale && <span className="tag">Možná zastaralé</span>}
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
        <button className="row__done" onClick={() => void finish(onDone)} aria-label={`Vyzvednuto: ${s.shop}`}>
          <Icon name="check" size={26} />
        </button>
      )}
      {stale && onArchive && (
        <button className="row__done row__arch" onClick={() => void finish(onArchive)} aria-label={`Archivovat: ${s.shop}`} title="Archivovat">
          <Icon name="archive" size={24} />
        </button>
      )}
    </div>
      </div>
    </div>
  )
}
