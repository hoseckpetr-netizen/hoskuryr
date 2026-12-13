import { createClient } from '@supabase/supabase-js'

// V prohlížeči smí být jen URL projektu a veřejný (anon/publishable) klíč.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = !!url && !!key

export const supabase = createClient(url ?? 'https://neni-nastaveno.invalid', key ?? 'neni-nastaveno', {
  auth: {
    // PKCE vrací přihlášení v ?code=..., ne v # (ten používá router aplikace).
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export const CACHE_KEY = 'hoskuryr-cache-v1'

/** Smaže všechna data uložená v telefonu (po odhlášení). */
export async function wipeLocalData() {
  try {
    localStorage.clear()
    sessionStorage.clear()
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
  } catch {
    /* nic */
  }
}
