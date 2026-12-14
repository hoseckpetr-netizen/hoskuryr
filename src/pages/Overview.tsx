import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Stage, type StageKind } from '../ui/Stage'
import { Loading } from '../ui/Splash'
import { ParcelRow } from '../ui/ParcelRow'
import { useStore } from '../data/store'
import { groupOf, isActive, type Group, type Shipment } from '../data/types'
import { isOverdue } from '../data/format'

const byDeadline = (a: Shipment, b: Shipment) =>
  (a.pickup_deadline ?? a.expected_delivery ?? '9999').localeCompare(b.pickup_deadline ?? b.expected_delivery ?? '9999')

export default function Overview() {
  const { shipments, loading, loadError, reload, update, showToast } = useStore()
  const [filter, setFilter] = useState<Group | 'vse'>('vse')

  const active = useMemo(() => shipments.filter(isActive), [shipments])
  const count = (g: Group) => active.filter((s) => groupOf(s) === g).length
  const shown = filter === 'vse' ? active : active.filter((s) => groupOf(s) === filter)

  const done = async (s: Shipment) => {
    const prev = { status: s.status, picked_up_at: s.picked_up_at }
    if (await update(s.id, { status: 'vyzvednuto', picked_up_at: new Date().toISOString() })) {
      showToast('Vyzvednuto', () => void update(s.id, prev))
    }
  }

  const archive = async (s: Shipment) => {
    const prev = { status: s.status, picked_up_at: s.picked_up_at }
    if (await update(s.id, { status: 'doruceno' })) showToast('Přesunuto do archivu', () => void update(s.id, prev))
  }

  // Jeden seznam podle naléhavosti: po lhůtě, k vyzvednutí, kurýr dnes, na cestě, objednáno.
  const rank = (s: Shipment) =>
    s.status === 'k_vyzvednuti' ? (isOverdue(s.pickup_deadline) ? 0 : 1) : s.status === 'dorucuje_kuryr' ? 2 : s.status === 'na_ceste' ? 3 : 4
  const sorted = useMemo(() => [...shown].sort((a, b) => rank(a) - rank(b) || byDeadline(a, b)), [shown])

  // Skupiny pod sebou (k vyzvednutí / na cestě / objednáno), mezi nimi jen mezera.
  const skupina = (s: Shipment) => (s.status === 'k_vyzvednuti' ? 0 : s.status === 'na_ceste' || s.status === 'dorucuje_kuryr' ? 1 : 2)
  const groups = useMemo(() => {
    const out: Shipment[][] = []
    let last = -1
    for (const s of sorted) {
      const g = skupina(s)
      if (g !== last) out.push([])
      out[out.length - 1].push(s)
      last = g
    }
    return out
  }, [sorted])

  const counters: { key: Group | 'vse'; label: string; n: number; icon?: StageKind }[] = [
    { key: 'vse', label: 'Vše', n: active.length, icon: 'vse' },
    { key: 'k_vyzvednuti', label: 'K vyzvednutí', n: count('k_vyzvednuti'), icon: 'k_vyzvednuti' },
    { key: 'na_ceste', label: 'Na cestě', n: count('na_ceste'), icon: 'na_ceste' },
    { key: 'objednano', label: 'Objednáno', n: count('objednano'), icon: 'objednano' },
  ]

  return (
    <>
      <div className="counters" role="group" aria-label="Filtr podle stavu">
        {counters.map((c) => (
          <button key={c.key} className={`counter${filter === c.key ? ' is-on' : ''}`} aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>
            <span className="counter__n">
              {c.icon && <Stage kind={c.icon} size={30} />}
              {c.n}
            </span>
            <span className="counter__l">{c.label}</span>
          </button>
        ))}
      </div>

      {loadError && navigator.onLine && (
        <div className="warn">
          <Icon name="alert" size={16} />
          <span style={{ flex: 1 }}>Data se nepodařilo načíst. {shipments.length > 0 ? 'Zobrazuji naposledy uložená.' : ''}</span>
          <button className="btn btn--ghost" onClick={() => void reload()}>Zkusit znovu</button>
        </div>
      )}

      {loading && shipments.length === 0 && <Loading />}

      {!loading && shown.length === 0 && !(loadError && shipments.length === 0) && (
        <div className="empty">
          <Icon name="box" size={44} />
          {shipments.length === 0 ? (
            <>
              <h2>Zatím tu nic není</h2>
              <p>Nové zásilky přibudou po přečtení pošty (do pár minut). Zásilku můžeš přidat i ručně tlačítkem Přidat.</p>
              <Link className="btn btn--ghost" to="/nastaveni">Kdy se pošta naposledy četla</Link>
            </>
          ) : active.length === 0 ? (
            <>
              <h2>Nic na tebe nečeká</h2>
              <p>Všechno je vyřízené. Starší zásilky najdeš v Archivu.</p>
            </>
          ) : (
            <>
              <h2>V tomto filtru nic není</h2>
              <button className="btn btn--ghost" onClick={() => setFilter('vse')}>Zobrazit vše</button>
            </>
          )}
        </div>
      )}

      {sorted.length > 0 && (
        <div className="groups">
          {groups.map((g, i) => (
            <section className="card" key={i}>
              {g.map((s) => (
                <ParcelRow key={s.id} s={s} onDone={done} onArchive={archive} />
              ))}
            </section>
          ))}
        </div>
      )}
    </>
  )
}
