import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Shipment, TimelineEvent } from './types'
import { CACHE_KEY, supabase } from '../lib/supabase'
import { useAuth } from './auth'

interface Store {
  shipments: Shipment[]
  loading: boolean
  /** Poslední načtení ze serveru se nepovedlo (zobrazují se případně uložená data). */
  loadError: boolean
  reload: () => Promise<void>
  get: (id: string) => Shipment | undefined
  /** Uloží změny. lock = pole, která se změnila ručně, automat je pak nepřepíše. */
  update: (id: string, patch: Partial<Shipment>, opts?: { lock?: boolean }) => Promise<boolean>
  add: (s: NewShipment) => Promise<string | null>
  remove: (id: string) => Promise<boolean>
  merge: (keep: string, drop: string) => Promise<boolean>
  toast: { text: string; undo?: () => void } | null
  showToast: (text: string, undo?: () => void) => void
  hideToast: () => void
}

export type NewShipment = Omit<Shipment, 'id' | 'events' | 'created_at' | 'locked_fields'>

const Ctx = createContext<Store | null>(null)

// Pole, která se zamykají po ruční úpravě. Stav a needs_review se nezamykají.
const LOCKABLE = ['shop', 'items', 'carrier', 'delivery_type', 'tracking_numbers', 'order_numbers', 'pickup_name', 'pickup_address', 'pickup_code', 'pickup_deadline', 'status', 'total_price', 'expected_delivery', 'courier_phone', 'opening_hours']

const COLUMNS = '*, events(event_type, occurred_at, summary, thread_id)'

type Row = Omit<Shipment, 'events'> & { events: { event_type: string; occurred_at: string; summary: string; thread_id: string | null }[] }

const fromRow = (r: Row): Shipment => ({
  ...r,
  total_price: r.total_price == null ? null : Number(r.total_price),
  pickup_lat: r.pickup_lat == null ? null : Number(r.pickup_lat),
  pickup_lng: r.pickup_lng == null ? null : Number(r.pickup_lng),
  events: [...(r.events ?? [])]
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    .map<TimelineEvent>((e) => ({ type: e.event_type, at: e.occurred_at, summary: e.summary, thread_id: e.thread_id })),
})

const readCache = (): Shipment[] => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const [shipments, setShipments] = useState<Shipment[]>(readCache)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [toast, setToast] = useState<Store['toast']>(null)
  const timer = useRef<number | undefined>(undefined)

  const hideToast = useCallback(() => setToast(null), [])
  const showToast = useCallback((text: string, undo?: () => void) => {
    window.clearTimeout(timer.current)
    setToast({ text, undo })
    timer.current = window.setTimeout(() => setToast(null), 5000)
  }, [])

  const apply = useCallback((list: Shipment[]) => {
    setShipments(list)
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list))
    } catch {
      /* plné úložiště: nevadí */
    }
  }, [])

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('shipments').select(COLUMNS).order('created_at', { ascending: false })
    if (!error && data) apply((data as unknown as Row[]).map(fromRow))
    else if (error) console.error('Načtení zásilek', error.message)
    setLoadError(!!error)
    setLoading(false)
  }, [apply])

  // Načtení po přihlášení a při návratu do aplikace.
  useEffect(() => {
    if (status !== 'ready') return
    void load()
    const onVis = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', load)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', load)
    }
  }, [status, load])

  // Po odhlášení se data z paměti aplikace odstraní.
  useEffect(() => {
    if (status === 'out') {
      setShipments([])
      setLoading(true)
    }
  }, [status])

  const fail = useCallback(
    (what: string, err?: { message?: string } | null) => {
      showToast(navigator.onLine ? `${what} se nepovedlo` : 'Bez připojení nejde ukládat')
      if (err) console.error(what, err.message)
      return false
    },
    [showToast],
  )

  const value = useMemo<Store>(
    () => ({
      shipments,
      loading,
      loadError,
      reload: load,
      get: (id) => shipments.find((s) => s.id === id),

      update: async (id, patch, opts) => {
        const old = shipments.find((s) => s.id === id)
        if (!old) return false
        const body: Record<string, unknown> = { ...patch }
        delete body.events
        if (opts?.lock && old.source === 'email') {
          const changed = LOCKABLE.filter((k) => k in patch && JSON.stringify((patch as Record<string, unknown>)[k]) !== JSON.stringify((old as unknown as Record<string, unknown>)[k]))
          if (changed.length) body.locked_fields = [...new Set([...old.locked_fields, ...changed])]
        }
        const { error } = await supabase.from('shipments').update(body).eq('id', id)
        if (error) return fail('Uložení', error)
        apply(shipments.map((s) => (s.id === id ? { ...s, ...(body as Partial<Shipment>) } : s)))
        return true
      },

      add: async (s) => {
        const { data, error } = await supabase.from('shipments').insert({ ...s, locked_fields: [] }).select('id').single()
        if (error || !data) {
          fail('Přidání', error)
          return null
        }
        await supabase.from('events').insert({ shipment_id: data.id, event_type: 'manual', summary: 'Přidáno ručně' })
        await load()
        return data.id as string
      },

      remove: async (id) => {
        const { error } = await supabase.from('shipments').delete().eq('id', id)
        if (error) return fail('Smazání', error)
        apply(shipments.filter((s) => s.id !== id))
        return true
      },

      merge: async (keep, drop) => {
        const { error } = await supabase.rpc('merge_shipments', { p_keep: keep, p_drop: drop })
        if (error) return fail('Sloučení', error)
        await load()
        return true
      },

      toast,
      showToast,
      hideToast,
    }),
    [shipments, loading, loadError, toast, showToast, hideToast, apply, load, fail],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider chybí')
  return v
}
