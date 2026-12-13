import { Link } from 'react-router-dom'
import { Bar } from '../ui/Bar'
import { Icon } from '../ui/Icon'
import { useStore } from '../data/store'
import { itemsSummary } from '../data/format'

export default function Review() {
  const { shipments, update, showToast } = useStore()
  const list = shipments.filter((s) => s.needs_review)
  return (
    <>
      <Bar title="Ke kontrole" />
      <p className="hint">Tyto záznamy přečetl automat s nízkou jistotou. Potvrď je, nebo oprav. Ručně opravená pole už automat nepřepíše.</p>
      {list.length === 0 && (
        <div className="empty">
          <Icon name="check" size={44} />
          <h2>Vše zkontrolováno</h2>
          <p>Pokud automat něčemu při čtení pošty nebude jistý, objeví se to tady.</p>
        </div>
      )}
      {list.map((s) => (
        <section className="card review" key={s.id}>
          <div className="review__t">
            <b>{s.shop}</b> · {itemsSummary(s.items)}
            <div className="muted">{s.carrier}{s.pickup_name ? ` · ${s.pickup_name}` : ''}</div>
          </div>
          <div className="review__b">
            <button className="btn btn--primary" onClick={async () => { if (await update(s.id, { needs_review: false })) showToast('Potvrzeno') }}>
              <Icon name="check" size={18} /> Potvrdit
            </button>
            <Link className="btn btn--ghost" to={`/pridat?uprava=${s.id}`}>
              <Icon name="edit" size={18} /> Opravit
            </Link>
          </div>
        </section>
      ))}
    </>
  )
}
