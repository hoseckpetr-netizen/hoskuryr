import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { placeIcon } from '../ui/Parts'
import { useStore } from '../data/store'
import { STATUS_LABEL, isActive } from '../data/types'
import { fmtDate, itemsSummary, monthLabel, pluralZasilky } from '../data/format'

const PERIODS = [
  { v: '', l: 'Období' },
  { v: '30', l: 'Posledních 30 dní' },
  { v: '90', l: 'Poslední 3 měsíce' },
  { v: '365', l: 'Poslední rok' },
]

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Archive() {
  const { shipments } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [carrier, setCarrier] = useState('')
  const [shop, setShop] = useState('')
  const [place, setPlace] = useState('')
  const [period, setPeriod] = useState('')

  const all = useMemo(() => shipments.filter((s) => !isActive(s)), [shipments])
  const opt = (f: (s: (typeof all)[number]) => string) => [...new Set(all.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs'))

  const date = (s: (typeof all)[number]) => s.picked_up_at ?? s.created_at

  const list = useMemo(() => {
    const needle = norm(q.trim())
    const since = period ? Date.now() - Number(period) * 86_400_000 : 0
    return all
      .filter((s) => (!carrier || s.carrier === carrier) && (!shop || s.shop === shop) && (!place || s.pickup_name === place))
      .filter((s) => !since || new Date(date(s)).getTime() >= since)
      .filter((s) => {
        if (!needle) return true
        const hay = [s.shop, s.pickup_name, s.carrier, ...s.items.map((i) => i.name), ...s.order_numbers, ...s.tracking_numbers].join(' ')
        return norm(hay).includes(needle)
      })
      .sort((a, b) => date(b).localeCompare(date(a)))
  }, [all, q, carrier, shop, place, period])

  const months = useMemo(() => {
    const m = new Map<string, typeof list>()
    for (const s of list) m.set(monthLabel(date(s)), [...(m.get(monthLabel(date(s))) ?? []), s])
    return [...m.entries()]
  }, [list])

  return (
    <>
      <div className="search">
        <Icon name="search" size={18} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hledat e-shop, zboží, místo…" aria-label="Hledat" />
      </div>
      <div className="filters">
        <Select label="Dopravce" v={carrier} set={setCarrier} options={opt((s) => s.carrier)} />
        <Select label="E-shop" v={shop} set={setShop} options={opt((s) => s.shop)} />
        <Select label="Místo" v={place} set={setPlace} options={opt((s) => s.pickup_name)} />
        <label className="select">
          <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Období">
            {PERIODS.map((p) => (
              <option key={p.v} value={p.v}>{p.l}</option>
            ))}
          </select>
          <Icon name="down" size={16} />
        </label>
      </div>

      {months.length === 0 && (
        <div className="empty">
          <Icon name="archive" size={44} />
          {all.length === 0 ? (
            <>
              <h2>Archiv je zatím prázdný</h2>
              <p>Sem se dostanou vyzvednuté, doručené a zrušené zásilky.</p>
            </>
          ) : (
            <>
              <h2>Nic nenalezeno</h2>
              <p>Zkus změnit hledání nebo filtry.</p>
            </>
          )}
        </div>
      )}

      {months.map(([month, items]) => (
        <section className="card" key={month}>
          <header className="card__head card__head--plain">
            <h2>{month}</h2>
            <span className="card__count">{items.length} {pluralZasilky(items.length)}</span>
          </header>
          {items.map((s) => (
            <button className="arow" key={s.id} onClick={() => nav(`/zasilka/${s.id}`)}>
              <Icon name={placeIcon(s.delivery_type)} size={20} className="row__ic" />
              <span className="row__text">
                <span className="row__l1"><b>{s.shop}</b> · {itemsSummary(s.items)}</span>
                <span className="row__l2"><span className="row__place">{s.carrier}{s.pickup_name ? ` · ${s.pickup_name}` : ''}</span></span>
              </span>
              <span className="arow__side">
                <span>{fmtDate(date(s))}</span>
                <span className="arow__st"><Icon name="check" size={13} />{STATUS_LABEL[s.status]}</span>
              </span>
            </button>
          ))}
        </section>
      ))}
    </>
  )
}

function Select({ label, v, set, options }: { label: string; v: string; set: (v: string) => void; options: string[] }) {
  return (
    <label className="select">
      <select value={v} onChange={(e) => set(e.target.value)} aria-label={label}>
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <Icon name="down" size={16} />
    </label>
  )
}
