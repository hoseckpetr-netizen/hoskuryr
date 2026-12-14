import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Confirm } from '../ui/Confirm'
import { ShopMark, Stage, isStage } from '../ui/Stage'
import { Card, StatusChip } from '../ui/Parts'
import { Bar } from '../ui/Bar'
import { useStore } from '../data/store'
import { DELIVERY_LABEL, STATUS_LABEL } from '../data/types'
import { daysUntil, fmtDate, fmtDateTime, formatPrice, isOverdue, itemsSummary, mapsLink, spaceCode } from '../data/format'

const trackingUrl = (carrier: string, n: string) => {
  const c = carrier.toLowerCase()
  if (c.includes('zásilkovna')) return `https://www.zasilkovna.cz/vyhledavani?number=${encodeURIComponent(n)}`
  if (c.includes('ppl')) return `https://www.ppl.cz/vyhledat-zasilku?shipmentId=${encodeURIComponent(n)}`
  if (c.includes('dhl')) return `https://www.dhl.com/cz-cs/home/tracking.html?tracking-id=${encodeURIComponent(n)}`
  return null
}

export default function Detail() {
  const { id } = useParams()
  const { get, shipments, remove, update, merge, showToast } = useStore()
  const nav = useNavigate()
  const [full, setFull] = useState(false)
  const [picking, setPicking] = useState(false)
  const [ask, setAsk] = useState<{ kind: 'smazat' } | { kind: 'slucit'; id: string; label: string } | null>(null)
  const s = id ? get(id) : undefined

  if (!s)
    return (
      <>
        <Bar title="Detail zásilky" />
        <div className="empty">
          <h2>Zásilka nenalezena</h2>
          <Link to="/" className="btn">Zpět na přehled</Link>
        </div>
      </>
    )

  const overdue = s.status === 'k_vyzvednuti' && isOverdue(s.pickup_deadline)
  const left = s.pickup_deadline ? daysUntil(s.pickup_deadline) : null
  const hasPlace = s.delivery_type !== 'kuryr' && !!s.pickup_name

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(s.pickup_code)
      showToast('Kód zkopírován')
    } catch {
      showToast('Kopírování se nepovedlo')
    }
  }

  const pickedUp = async () => {
    const prev = { status: s.status, picked_up_at: s.picked_up_at }
    if (await update(s.id, { status: 'vyzvednuto', picked_up_at: new Date().toISOString() })) {
      showToast('Vyzvednuto', () => void update(s.id, prev))
      nav('/')
    }
  }

  const del = async () => {
    setAsk(null)
    if (await remove(s.id)) nav(-1)
  }

  const doMerge = async (otherId: string) => {
    setAsk(null)
    setPicking(false)
    if (await merge(s.id, otherId)) showToast('Zásilky sloučeny')
  }

  const others = shipments.filter((x) => x.id !== s.id)
  const threads = [...new Set(s.events.map((e) => e.thread_id).filter((t): t is string => !!t))]

  return (
    <>
      <Bar title="Detail zásilky" right={<StatusChip status={s.status} overdue={overdue} />} />

      {s.pickup_code && s.status === 'k_vyzvednuti' && (
        <div className="codecard">
          <div>
            <div className="codecard__l">Kód pro vyzvednutí</div>
            <div className="codecard__code">{spaceCode(s.pickup_code)}</div>
          </div>
          <div className="codecard__btns">
            <button className="btn btn--ghost" onClick={copy}>
              <Icon name="copy" size={18} />
              Kopírovat
            </button>
            <button className="btn btn--ghost" onClick={() => setFull(true)}>
              <Icon name="eye" size={18} />
              Ukázat kód
            </button>
          </div>
        </div>
      )}

      {s.status === 'k_vyzvednuti' && s.pickup_deadline && (
        <div className={`deadline${overdue || (left ?? 9) <= 2 ? ' deadline--urgent' : ''}`}>
          <Icon name="clock" size={18} />
          <span>
            {overdue ? 'Lhůta vypršela' : left === 0 ? 'Vyzvednout dnes' : left === 1 ? `Vyzvednout do zítřka ${fmtDate(s.pickup_deadline)}` : `Vyzvednout do ${fmtDate(s.pickup_deadline)}`}
          </span>
          <span className="deadline__r">{overdue ? 'po lhůtě' : `zbývá ${left} ${left === 1 ? 'den' : left && left >= 2 && left <= 4 ? 'dny' : 'dní'}`}</span>
        </div>
      )}

      {hasPlace && (
        <Card title={DELIVERY_LABEL[s.delivery_type]} icon="pin" count={s.carrier}>
          <div className="place">
            <div className="place__txt">
              <strong>{s.pickup_name}</strong>
              {s.pickup_address && <div>{s.pickup_address}</div>}
              {s.opening_hours && <div className="muted">Otevřeno: {s.opening_hours}</div>}
            </div>
            <a className="btn btn--primary" href={mapsLink(s)} target="_blank" rel="noreferrer">
              <Icon name="nav" size={18} />
              Navigovat
            </a>
          </div>
        </Card>
      )}

      {s.delivery_type === 'kuryr' && (
        <Card title="Kurýr domů" icon="truck" count={s.carrier}>
          <div className="place">
            <div className="place__txt">
              {s.expected_delivery ? <strong>Očekávané doručení {fmtDate(s.expected_delivery)}</strong> : <strong>Termín zatím neznámý</strong>}
            </div>
            {s.courier_phone && (
              <a className="btn btn--primary" href={`tel:${s.courier_phone.replace(/\s/g, '')}`}>
                <Icon name="phone" size={18} />
                Zavolat
              </a>
            )}
          </div>
        </Card>
      )}

      <Card title="Zásilka" icon="parcel">
        <dl className="kv">
          <Row k="E-shop · dopravce" v={<><ShopMark shop={s.shop} domain={s.shop_domain} size={20} />{[s.shop, s.carrier].filter(Boolean).join(' · ')}</>} />
          <Row
            k="Zboží"
            v={
              <ul className="items">
                {s.items.map((i, n) => (
                  <li key={n}>
                    {i.name}
                    {i.qty > 1 ? ` ×${i.qty}` : ''}
                  </li>
                ))}
              </ul>
            }
          />
          <Row k="Cena" v={formatPrice(s.total_price, s.currency)} />
          {s.order_numbers.length > 0 && <Row k="Číslo objednávky" v={<span className="mono">{s.order_numbers.join(', ')}</span>} />}
          {s.tracking_numbers.map((t) => {
            const url = trackingUrl(s.carrier, t)
            return <Row key={t} k="Sledovací číslo" v={url ? <a className="mono" href={url} target="_blank" rel="noreferrer">{t}</a> : <span className="mono">{t}</span>} />
          })}
        </dl>
      </Card>

      <details className="card card--fold">
        <summary>
          <header className="card__head">
            <h2>
              <Icon name="clock" size={16} />
              Průběh doručení
            </h2>
            <span className="card__count">
              {s.events[0] ? `${s.events[0].summary} · ${fmtDateTime(s.events[0].at)}` : 'zatím nic'}
              <Icon name="down" size={14} className="fold__chev" />
            </span>
          </header>
        </summary>
        <ol className="timeline">
          {s.events.map((e, n) => (
            <li key={n} className={n === 0 ? 'is-now' : ''}>
              <Stage kind={isStage(e.type) ? e.type : 'objednano'} size={22} />
              <span className="timeline__body">
                <span className="timeline__sum">{e.summary}</span>
              </span>
              <span className="timeline__t">{fmtDateTime(e.at)}</span>
            </li>
          ))}
          {s.events.length === 0 && <li><span className="timeline__dot" /><span className="timeline__body">Zatím žádné události</span></li>}
        </ol>
        {threads.length > 0 && (
          <p className="gmail">
            <Icon name="mail" size={16} />
            {threads.map((t, n) => (
              <a key={t} href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(t)}`} target="_blank" rel="noreferrer">
                {threads.length > 1 ? `Zdrojový e-mail ${n + 1} v Gmailu` : 'Zdrojový e-mail v Gmailu'}
              </a>
            ))}
          </p>
        )}
      </details>

      <div className="actions">
        {s.status === 'k_vyzvednuti' && (
          <button className="btn btn--primary btn--wide" onClick={() => void pickedUp()}>
            <Icon name="check" size={18} />
            Vyzvednuto
          </button>
        )}
        <Link className="btn btn--ghost" to={`/pridat?uprava=${s.id}`}>
          <Icon name="edit" size={18} />
          Upravit
        </Link>
        <button className="btn btn--ghost" onClick={() => setPicking(true)} disabled={others.length === 0}>
          <Icon name="merge" size={18} />
          Sloučit
        </button>
        <button className="btn btn--danger" onClick={() => setAsk({ kind: 'smazat' })}>
          <Icon name="trash" size={18} />
          Smazat
        </button>
      </div>

      {picking && !ask && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Sloučit s jinou zásilkou">
          <div className="sheet__box">
            <header className="sheet__head">
              <h2>Sloučit s jinou zásilkou</h2>
              <button className="top__btn" onClick={() => setPicking(false)} aria-label="Zavřít">
                <Icon name="close" size={22} />
              </button>
            </header>
            <p className="hint">Vyber zásilku, která se připojí k této. Prázdná pole se doplní, události se přesunou.</p>
            {others.map((o) => {
              const label = `${o.shop} · ${itemsSummary(o.items)}`
              return (
                <button key={o.id} className="arow" onClick={() => setAsk({ kind: 'slucit', id: o.id, label })}>
                  <span className="row__text">
                    <span className="row__l1">{label}</span>
                    <span className="row__l2">{o.carrier} · {STATUS_LABEL[o.status]}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {ask?.kind === 'smazat' && (
        <Confirm
          danger
          title="Smazat zásilku?"
          text={`Zásilka „${s.shop}“ se smaže i s celým průběhem. Vrátit ji už nepůjde.`}
          confirmLabel="Smazat"
          onConfirm={() => void del()}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask?.kind === 'slucit' && (
        <Confirm
          title="Sloučit zásilky?"
          text={`„${ask.label}“ se připojí k této zásilce. Druhá zásilka zmizí a její události se přesunou sem.`}
          confirmLabel="Sloučit"
          onConfirm={() => void doMerge(ask.id)}
          onCancel={() => setAsk(null)}
        />
      )}

      {full && (
        <div className="fullcode" role="dialog" aria-modal="true" aria-label="Kód pro vyzvednutí">
          <button className="fullcode__x" onClick={() => setFull(false)} aria-label="Zavřít">
            <Icon name="close" size={24} />
          </button>
          <div className="fullcode__l">{s.carrier} · {s.pickup_name}</div>
          <div className="fullcode__code">{spaceCode(s.pickup_code)}</div>
        </div>
      )}
    </>
  )
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="kv__row">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  )
}
