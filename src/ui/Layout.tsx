import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { MailCheck } from './MailCheck'
import { useStore } from '../data/store'
import { useAuth } from '../data/auth'

const base = import.meta.env.BASE_URL

export function Layout() {
  const { toast, hideToast, shipments } = useStore()
  const { offline } = useAuth()
  const nav = useNavigate()
  const [mail, setMail] = useState(false)
  const { pathname } = useLocation()
  const first = useRef(true)
  const [mark, setMark] = useState(0)
  useEffect(() => {
    // Přechod mezi stránkami: krátká animace loga (ne při prvním načtení a ne s omezeným pohybem).
    if (first.current) {
      first.current = false
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setMark((n) => n + 1)
    const t = window.setTimeout(() => setMark(0), 540)
    return () => window.clearTimeout(t)
  }, [pathname])
  const review = shipments.filter((s) => s.needs_review).length
  const root = pathname === '/' || pathname === '/archiv'

  return (
    <div className="app">
      {root && (
        <header className="top">
          <picture>
            <source media="(prefers-color-scheme: dark)" srcSet={`${base}logo/logo-vodorovne-tmave.svg`} />
            <img className="top__logo" src={`${base}logo/logo-vodorovne-svetle.svg`} alt="Hoškurýr" height={36} />
          </picture>
          <div className="top__actions">
            {review > 0 && (
              <button className="top__btn" onClick={() => nav('/kontrola')} aria-label={`Ke kontrole: ${review}`}>
                <Icon name="alert" size={20} />
                <span className="badge">{review}</span>
              </button>
            )}
            <button className="top__btn" onClick={() => setMail(true)} aria-label="Kontrola pošty">
              <Icon name="mail" size={20} />
            </button>
            <button className="top__btn" onClick={() => nav('/nastaveni')} aria-label="Nastavení">
              <Icon name="gear" size={20} />
            </button>
          </div>
        </header>
      )}
      {mail && <MailCheck onClose={() => setMail(false)} />}
      {offline && <div className="offline">Bez připojení: ukázána poslední uložená data, nejdou měnit.</div>}
      {mark > 0 && (
        <div className="routemark" key={mark} aria-hidden="true">
          <div className="routemark__in">
            <img src={`${base}logo/symbol.svg`} alt="" />
          </div>
        </div>
      )}
      <main className="main page" id="obsah" key={pathname}>
        <Outlet />
      </main>
      {toast && (
        <div className="toast" role="status">
          <Icon name="check" size={18} className="toast__ic" />
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo?.()
                hideToast()
              }}
            >
              Zpět
            </button>
          )}
        </div>
      )}
      <nav className="dock" aria-label="Hlavní navigace">
        <NavLink to="/" end className="dock__item">
          <Icon name="parcel" size={22} />
          <span>Přehled</span>
        </NavLink>
        <NavLink to="/archiv" className="dock__item">
          <Icon name="archive" size={22} />
          <span>Archiv</span>
        </NavLink>
        <NavLink to="/pridat" className="dock__add">
          <Icon name="plus" size={18} />
          Přidat
        </NavLink>
      </nav>
    </div>
  )
}
