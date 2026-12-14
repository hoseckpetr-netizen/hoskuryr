import { useEffect, useRef } from 'react'
import { Icon, type IconName } from './Icon'

/** Potvrzovací okno ve stylu aplikace (místo okna prohlížeče). Esc nebo klepnutí mimo okno = zrušit. */
export function Confirm({
  title,
  text,
  confirmLabel,
  danger,
  icon,
  onConfirm,
  onCancel,
}: {
  title: string
  text: string
  confirmLabel: string
  danger?: boolean
  icon?: IconName
  onConfirm: () => void
  onCancel: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    cancelRef.current?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onCancel])
  return (
    <div className="sheet sheet--confirm" role="alertdialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="sheet__box confirm" onClick={(e) => e.stopPropagation()}>
        <div className={`confirm__ic${danger ? ' confirm__ic--danger' : ''}`}>
          <Icon name={icon ?? (danger ? 'trash' : 'merge')} size={26} />
        </div>
        <h2 className="confirm__t">{title}</h2>
        <p className="confirm__x">{text}</p>
        <div className="confirm__btns">
          <button ref={cancelRef} className="btn btn--ghost" onClick={onCancel}>
            Zrušit
          </button>
          <button className={`btn ${danger ? 'btn--danger-fill' : 'btn--primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
