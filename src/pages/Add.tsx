import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Bar } from '../ui/Bar'
import { Icon } from '../ui/Icon'
import { statusIcon } from '../ui/Parts'
import { useStore } from '../data/store'
import { DELIVERY_LABEL, STATUS_LABEL, type DeliveryType, type Status } from '../data/types'

const CARRIERS = ['Zásilkovna', 'Balíkovna', 'PPL', 'DPD']
const STATUSES: Status[] = ['k_vyzvednuti', 'na_ceste', 'objednano']
const DELIVERY: DeliveryType[] = ['vydejni_misto', 'box', 'prodejna', 'kuryr']

const toDateInput = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('sv-SE') : '')

export default function Add() {
  const { get, add, update, showToast } = useStore()
  const [saving, setSaving] = useState(false)
  const nav = useNavigate()
  const [params] = useSearchParams()
  const editing = params.get('uprava')
  const old = editing ? get(editing) : undefined

  const [shop, setShop] = useState(old?.shop ?? '')
  const [items, setItems] = useState(old?.items.map((i) => i.name).join(', ') ?? '')
  const [carrier, setCarrier] = useState(old?.carrier ?? 'Zásilkovna')
  const [custom, setCustom] = useState(old && !CARRIERS.includes(old.carrier) ? old.carrier : '')
  const [tracking, setTracking] = useState(old?.tracking_numbers[0] ?? '')
  const [type, setType] = useState<DeliveryType>(old?.delivery_type ?? 'vydejni_misto')
  const [place, setPlace] = useState(old?.pickup_name ?? '')
  const [code, setCode] = useState(old?.pickup_code ?? '')
  const [until, setUntil] = useState(toDateInput(old?.pickup_deadline ?? null))
  const [status, setStatus] = useState<Status>(old && STATUSES.includes(old.status) ? old.status : 'na_ceste')

  const carrierName = custom.trim() || carrier

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const patch = {
      shop: shop.trim(),
      items: items
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
        .map((name) => ({ name, qty: 1, price: null })),
      carrier: carrierName,
      delivery_type: type,
      tracking_numbers: tracking.trim() ? [tracking.trim()] : [],
      pickup_name: type === 'kuryr' ? '' : place.trim(),
      pickup_code: code.replace(/\s/g, ''),
      pickup_deadline: until ? new Date(`${until}T23:59:00`).toISOString() : null,
      status: (type === 'kuryr' && status === 'k_vyzvednuti' ? 'na_ceste' : status) as Status,
    }
    setSaving(true)
    void (async () => {
      if (old) {
        if (await update(old.id, patch, { lock: true })) {
          showToast('Zásilka uložena')
          nav(-1)
        }
      } else {
        const id = await add({
          currency: 'CZK',
          total_price: null,
          order_numbers: [],
          pickup_address: '',
          pickup_lat: null,
          pickup_lng: null,
          opening_hours: '',
          expected_delivery: null,
          courier_phone: null,
          needs_review: false,
          source: 'manual',
          picked_up_at: null,
          ...patch,
        })
        if (id) {
          showToast('Zásilka přidána')
          nav('/')
        }
      }
      setSaving(false)
    })()
  }

  return (
    <>
      <Bar title={old ? 'Upravit zásilku' : 'Přidat zásilku'} close right={<span className="bar__note">{old ? '' : 'Ruční zadání'}</span>} />
      <form className="form card" onSubmit={submit}>
        <label className="field">
          <span>E-shop</span>
          <input required value={shop} onChange={(e) => setShop(e.target.value)} placeholder="např. Alza.cz, Knihobot" />
        </label>
        <label className="field">
          <span>Zboží</span>
          <input value={items} onChange={(e) => setItems(e.target.value)} placeholder="např. Bezdrátová myš (více položek odděl čárkou)" />
        </label>

        <fieldset className="field">
          <legend>Dopravce</legend>
          <div className="pills">
            {CARRIERS.map((c) => (
              <button type="button" key={c} className={`pill${!custom && carrier === c ? ' is-on' : ''}`} aria-pressed={!custom && carrier === c} onClick={() => { setCarrier(c); setCustom('') }}>
                {c}
              </button>
            ))}
          </div>
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="nebo vlastní dopravce" aria-label="Vlastní dopravce" />
        </fieldset>

        <label className="field">
          <span>Sledovací číslo</span>
          <input className="mono" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="např. Z 4829 1034 881" />
        </label>

        <fieldset className="field">
          <legend>Způsob doručení</legend>
          <div className="pills">
            {DELIVERY.map((d) => (
              <button type="button" key={d} className={`pill${type === d ? ' is-on' : ''}`} aria-pressed={type === d} onClick={() => setType(d)}>
                {DELIVERY_LABEL[d]}
              </button>
            ))}
          </div>
        </fieldset>

        {type !== 'kuryr' && (
          <label className="field">
            <span>Místo vyzvednutí</span>
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="např. Z-BOX Třída Míru, Pardubice" />
          </label>
        )}

        <div className="field2">
          <label className="field">
            <span>Kód</span>
            <input className="mono" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="482 910" />
          </label>
          <label className="field">
            <span>Vyzvednout do</span>
            <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </label>
        </div>

        <fieldset className="field">
          <legend>Stav</legend>
          <div className="pills">
            {STATUSES.map((st) => (
              <button type="button" key={st} className={`pill${status === st ? ' is-on' : ''}`} aria-pressed={status === st} onClick={() => setStatus(st)}>
                <Icon name={statusIcon(st)} size={16} />
                {STATUS_LABEL[st]}
              </button>
            ))}
          </div>
        </fieldset>

        <button className="btn btn--primary btn--wide" type="submit" disabled={saving}>{saving ? 'Ukládám…' : 'Uložit zásilku'}</button>
      </form>
    </>
  )
}
