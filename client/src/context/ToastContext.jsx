import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar'

const ToastContext = createContext(null)

let counter = 0

export function ToastProvider ({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (toast) => {
      const id = ++counter
      setToasts((prev) => [...prev.slice(-3), { id, ...toast }])
      setTimeout(() => dismiss(id), toast.duration ?? 6000)
    },
    [dismiss]
  )

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast" onClick={() => (t.onClick ? (t.onClick(), dismiss(t.id)) : dismiss(t.id))}>
            {t.actor ? <Avatar name={t.actor.name} color={t.actor.avatarColor} size={32} /> : <span className="toast-dot" />}
            <div className="toast-body">
              {t.title && <strong>{t.title}</strong>}
              <span>{t.message}</span>
            </div>
            <button
              className="toast-close"
              aria-label="Dismiss"
              onClick={(e) => {
                e.stopPropagation()
                dismiss(t.id)
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
