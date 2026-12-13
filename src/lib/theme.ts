export type Vzhled = 'auto' | 'svetly' | 'tmavy'
const KEY = 'hk-vzhled'

export function getVzhled(): Vzhled {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'svetly' || v === 'tmavy' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

/** Uloží volbu v tomto zařízení; samotné přepnutí udělá skript v index.html. */
export function setVzhled(v: Vzhled) {
  try {
    if (v === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, v)
  } catch {
    /* bez úložiště se volba jen nezapamatuje */
  }
  window.dispatchEvent(new Event('hk-vzhled'))
}
