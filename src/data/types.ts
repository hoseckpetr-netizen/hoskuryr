export type Status =
  | 'objednano'
  | 'na_ceste'
  | 'dorucuje_kuryr'
  | 'k_vyzvednuti'
  | 'vyzvednuto'
  | 'doruceno'
  | 'zruseno'

export type DeliveryType = 'box' | 'vydejni_misto' | 'prodejna' | 'kuryr'

export interface Item {
  name: string
  qty: number
  price: number | null
}

export interface TimelineEvent {
  type: string
  at: string // ISO
  summary: string
  thread_id?: string | null
}

export interface Shipment {
  id: string
  shop: string
  items: Item[]
  total_price: number | null
  currency: string
  carrier: string
  delivery_type: DeliveryType
  order_numbers: string[]
  tracking_numbers: string[]
  status: Status
  pickup_name: string
  pickup_address: string
  pickup_lat: number | null
  pickup_lng: number | null
  opening_hours: string
  pickup_code: string
  pickup_deadline: string | null // ISO
  expected_delivery: string | null // ISO datum
  courier_phone: string | null
  needs_review: boolean
  locked_fields: string[]
  source: 'email' | 'manual'
  created_at: string
  picked_up_at: string | null
  /** Doména webu obchodu (kvůli logu); u starších záznamů chybí. */
  shop_domain?: string
  events: TimelineEvent[]
}

export const STATUS_LABEL: Record<Status, string> = {
  objednano: 'Objednáno',
  na_ceste: 'Na cestě',
  dorucuje_kuryr: 'Doručuje kurýr',
  k_vyzvednuti: 'K vyzvednutí',
  vyzvednuto: 'Vyzvednuto',
  doruceno: 'Doručeno',
  zruseno: 'Zrušeno',
}

export const DELIVERY_LABEL: Record<DeliveryType, string> = {
  box: 'Box',
  vydejni_misto: 'Výdejní místo',
  prodejna: 'Prodejna',
  kuryr: 'Kurýr domů',
}

export type Group = 'k_vyzvednuti' | 'na_ceste' | 'objednano'

export const isActive = (s: Shipment) =>
  s.status === 'objednano' || s.status === 'na_ceste' || s.status === 'dorucuje_kuryr' || s.status === 'k_vyzvednuti'

export const groupOf = (s: Shipment): Group =>
  s.status === 'k_vyzvednuti' ? 'k_vyzvednuti' : s.status === 'objednano' ? 'objednano' : 'na_ceste'
