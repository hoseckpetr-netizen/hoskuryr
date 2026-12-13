import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Card } from '../ui/Parts'
import { Loading } from '../ui/Splash'
import { ParcelRow } from '../ui/ParcelRow'
import { useStore } from '../data/store'
import { groupOf, isActive, type Group, type Shipment } from '../data/types'
import { isOverdue, pluralZasilky } from '../data/format'

const GROUPS: { key: Group; title: string; icon: 'box' | 'truck' | 'cart'; tone: string }[] = [
  { key: 'k_vyzvednuti', title: 'K vyzvednutí', icon: 'box', tone: 'pickup' },
  { key: 'na_ceste', title: 'Na cestě', icon: 'truck', tone: 'transit' },
  { key: 'objednano', title: 'Objednáno', icon: 'cart', tone: 'ordered' },
]

const byDeadline = (a: Shipment, b: Shipment) =>
  (a.pickup_deadline ?? a.expected_delivery ?? '9999').localeCompare(b.pickup_deadline ?? b.expected_delivery ?? '9999')

export default function Overview() {
  const { shipments, loading, loadError, reload, update, showToast } = useStore()
  const [filter, setFilter] = useState<Group | 'vse'>('vse')
  const [view, setView] = useState<'stav' | 'misto'>('stav')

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

  const byPlace = useMemo(() => {
    const m = new Map<string, Shipment[]>()
    for (const s of shown) {
      const k = s.delivery_type === 'kuryr' ? 'Kurýr domů' : s.pickup_name || 'Místo zatím neznámé'
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [shown])

  const counters: { key: Group | 'vse'; label: string; n: number; icon?: 'box' | 'truck' | 'cart' }[] = [
    { key: 'vse', label: 'Vše', n: active.length },
    { key: 'k_vyzvednuti', label: 'K vyzvednutí', n: count('k_vyzvednuti'), icon: 'box' },
    { key: 'na_ceste', label: 'Na cestě', n: count('na_ceste'), icon: 'truck' },
    { key: 'objednano', label: 'Objednáno', n: count('objednano'), icon: 'cart' },
  ]

  return (
    <>
      <div className="counters" role="group" aria-label="Filtr podle stavu">
        {counters.map((c) => (
          <button key={c.key} className={`counter${filter === c.key ? ' is-on' : ''}`} aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>
            <span className="counter__n">
              {c.icon && <Icon name={c.icon} size={15} />}
              {c.n}
            </span>
            <span className="counter__l">{c.label}</span>
          </button>
        ))}
      </div>

      <div className="seg" role="group" aria-label="Seskupení">
        <button className={view === 'stav' ? 'is-on' : ''} aria-pressed={view === 'stav'} onClick={() => setView('stav')}>
          Podle stavu
        </button>
        <button className={view === 'misto' ? 'is-on' : ''} aria-pressed={view === 'misto'} onClick={() => setView('misto')}>
          Podle místa
        </button>
      </div>

      {count('k_vyzvednuti') > 0 && filter !== 'objednano' && filter !== 'na_ceste' && (
        <p className="hint">Tip: zásilku „K vyzvednutí“ přejeď prstem doprava = vyzvednuto, doleva = navigovat.</p>
      )}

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
              <p>Nové zásilky přibudou po čtení pošty (třikrát denně). Zásilku můžeš přidat i ručně tlačítkem Přidat.</p>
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

      {view === 'stav' &&
        GROUPS.map((g) => {
          const list = shown.filter((s) => groupOf(s) === g.key).sort((a, b) => Number(isOverdue(b.pickup_deadline)) - Number(isOverdue(a.pickup_deadline)) || byDeadline(a, b))
          if (!list.length) return null
          return (
            <Card key={g.key} title={g.title} icon={g.icon} tone={g.tone} count={`${list.length} ${pluralZasilky(list.length)}`}>
              {list.map((s) => (
                <ParcelRow key={s.id} s={s} onDone={done} onArchive={archive} />
              ))}
            </Card>
          )
        })}

      {view === 'misto' &&
        byPlace.map(([place, list]) => (
          <Card key={place} title={place} icon="pin" count={`${list.length} ${pluralZasilky(list.length)}`}>
            {list.sort(byDeadline).map((s) => (
              <ParcelRow key={s.id} s={s} onDone={done} onArchive={archive} />
            ))}
          </Card>
        ))}
    </>
  )
}
