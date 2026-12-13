import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CACHE_KEY, configured, supabase, wipeLocalData } from '../lib/supabase'

type Status = 'loading' | 'out' | 'denied' | 'ready'

interface Auth {
  status: Status
  email: string | null
  /** Aplikace běží bez přihlášení k serveru jen nad uloženými daty (offline). */
  offline: boolean
  error: string | null
  signIn: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [session, setSession] = useState<Session | null>(null)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const check = useCallback(async (s: Session | null) => {
    setSession(s)
    if (!s) return setStatus('out')
    const { data, error: err } = await supabase.rpc('is_owner')
    if (err) {
      // Bez připojení použijeme uložená data, pokud nějaká jsou.
      if (!navigator.onLine && localStorage.getItem(CACHE_KEY)) {
        setOffline(true)
        return setStatus('ready')
      }
      setError('Nepodařilo se ověřit přístup. Zkus to znovu.')
      return setStatus('out')
    }
    setOffline(false)
    setStatus(data === true ? 'ready' : 'denied')
  }, [])

  useEffect(() => {
    if (!configured) {
      setError('Aplikace nemá nastavené připojení k databázi.')
      setStatus('out')
      return
    }
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      if (!data.session && !navigator.onLine && localStorage.getItem(CACHE_KEY)) {
        setOffline(true)
        setStatus('ready')
      } else {
        void check(data.session)
      }
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN') {
        // Odstraní ?code=… z adresy po přihlášení.
        window.history.replaceState({}, '', window.location.pathname + window.location.hash)
        setTimeout(() => void check(s), 0)
      } else if (event === 'SIGNED_OUT') {
        setStatus('out')
        setSession(null)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [check])

  const signIn = useCallback(async () => {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + import.meta.env.BASE_URL, queryParams: { prompt: 'select_account' } },
    })
    if (err) setError('Přihlášení se nepovedlo. Zkus to znovu.')
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut().catch(() => {})
    await wipeLocalData()
    setStatus('out')
    setSession(null)
    setOffline(false)
  }, [])

  const value = useMemo<Auth>(
    () => ({ status, email: session?.user.email ?? null, offline, error, signIn, signOut }),
    [status, session, offline, error, signIn, signOut],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('AuthProvider chybí')
  return v
}
