import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Shipment } from './types'
import { demoShipments } from './demo'

// Fáze 1: data jsou jen v paměti prohlížeče (ukázková). Ve fázi 2 je nahradí Supabase.
interface Store {
  shipments: Shipment[]
  get: (id: string) => Shipment | undefined
  update: (id: string, patch: Partial<Shipment>) => void
  add: (s: Shipment) => void
  remove: (id: string) => void
  toast: { text: string; undo?: () => void } | null
  showToast: (text: string, undo?: () => void) => void
  hideToast: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [shipments, setShipments] = useState<Shipment[]>(demoShipments)
  const [toast, setToast] = useState<Store['toast']>(null)
  const [timer, setTimer] = useState<number | undefined>()

  const hideToast = useCallback(() => setToast(null), [])
  const showToast = useCallback(
    (text: string, undo?: () => void) => {
      window.clearTimeout(timer)
      setToast({ text, undo })
      setTimer(window.setTimeout(() => setToast(null), 5000))
    },
    [timer],
  )

  const value = useMemo<Store>(
    () => ({
      shipments,
      get: (id) => shipments.find((s) => s.id === id),
      update: (id, patch) => setShipments((l) => l.map((s) => (s.id === id ? { ...s, ...patch } : s))),
      add: (s) => setShipments((l) => [s, ...l]),
      remove: (id) => setShipments((l) => l.filter((s) => s.id !== id)),
      toast,
      showToast,
      hideToast,
    }),
    [shipments, toast, showToast, hideToast],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider chybí')
  return v
}
