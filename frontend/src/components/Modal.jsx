import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function Modal({ title, onClose, children, size = 'md' }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const lgStyle = size === 'lg' ? {
    width: 'min(90vw, 1100px)',
    height: '88vh',
    maxHeight: '88vh',
    display: 'flex',
    flexDirection: 'column',
  } : {}

  return createPortal(
    <div className="app-modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="app-modal" style={lgStyle}>
        <div className="app-modal-header">
          <h3 className="app-modal-title">{title}</h3>
          <button onClick={onClose} className="app-modal-close">&times;</button>
        </div>
        <div className="app-modal-body" style={size === 'lg' ? { flex: 1, overflow: 'hidden', padding: 0 } : {}}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}
