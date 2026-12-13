import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

export function Bar({ title, right, close }: { title: string; right?: React.ReactNode; close?: boolean }) {
  const nav = useNavigate()
  return (
    <header className="bar">
      <button className="top__btn" onClick={() => nav(-1)} aria-label={close ? 'Zavřít' : 'Zpět'}>
        <Icon name={close ? 'close' : 'back'} size={22} />
      </button>
      <h1>{title}</h1>
      {right}
    </header>
  )
}
