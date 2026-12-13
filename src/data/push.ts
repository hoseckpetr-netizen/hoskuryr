import { supabase } from '../lib/supabase'

const PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type PushState = 'unsupported' | 'no-key' | 'denied' | 'off' | 'on'

const toBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

const b64 = (buf: ArrayBuffer | null) => {
  if (!buf) return ''
  let s = ''
  new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function current() {
  const reg = await navigator.serviceWorker.ready
  return { reg, sub: await reg.pushManager.getSubscription() }
}

/** Stav upozornění v tomto telefonu. */
export async function pushState(): Promise<PushState> {
  if (!supported() || !import.meta.env.PROD) return 'unsupported'
  if (!PUBLIC_KEY) return 'no-key'
  if (Notification.permission === 'denied') return 'denied'
  const { sub } = await current()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

/** Požádá o povolení, zaregistruje telefon a uloží registraci do databáze. Vrací text chyby nebo null. */
export async function enablePush(): Promise<string | null> {
  if (!supported() || !PUBLIC_KEY) return 'Upozornění tady nejsou k dispozici.'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'Upozornění nejsou povolená. Povol je v nastavení prohlížeče pro tuto stránku.'
  const { reg, sub: old } = await current()
  const sub = old ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(PUBLIC_KEY) }))
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: sub.endpoint, p256dh: b64(sub.getKey('p256dh')), auth: b64(sub.getKey('auth')) }, { onConflict: 'endpoint' })
  return error ? 'Registraci telefonu se nepodařilo uložit.' : null
}

/** Odregistruje tento telefon. */
export async function disablePush(): Promise<void> {
  const { sub } = await current()
  if (!sub) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

/** Pošle zkušební upozornění na všechny registrované telefony. Vrací text chyby nebo null. */
export async function sendTest(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('notify', { body: { test: true } })
  if (!error && data && typeof data.sent === 'number') return data.sent > 0 ? null : 'Upozornění se nepodařilo doručit.'
  let msg = 'Zkušební upozornění se nepodařilo odeslat.'
  try {
    const j = await (error as { context?: Response })?.context?.json()
    if (j?.error) msg = String(j.error)
  } catch {
    /* necháme obecnou zprávu */
  }
  return msg
}
