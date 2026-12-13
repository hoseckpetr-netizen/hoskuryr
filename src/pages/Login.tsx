import { useAuth } from '../data/auth'

const base = import.meta.env.BASE_URL

export default function Login() {
  const { status, email, error, signIn, signOut } = useAuth()
  const denied = status === 'denied'
  return (
    <div className="login">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet={`${base}logo/logo-na-vysku-tmave.svg`} />
        <img src={`${base}logo/logo-na-vysku-svetle.svg`} alt="Hoškurýr" width={180} />
      </picture>
      {denied ? (
        <>
          <h1>Tento účet nemá přístup</h1>
          <p className="muted">Přihlášen jako {email}. Aplikace je soukromá, žádná data se neukazují.</p>
          <button className="btn btn--ghost btn--wide" onClick={() => void signOut()}>Odhlásit se</button>
        </>
      ) : (
        <>
          <h1>Přihlášení</h1>
          <p className="muted">Soukromá aplikace na sledování zásilek.</p>
          {error && <p className="warn" role="alert">{error}</p>}
          <button className="btn btn--primary btn--wide" onClick={() => void signIn()}>Přihlásit se Googlem</button>
        </>
      )}
    </div>
  )
}
