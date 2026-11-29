import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** Right-click menu of a device on the topology map: Edit, or Delete after a
 *  second "are you sure" step. Esc or a click elsewhere closes it. */
export default function DeviceMenu({ menu, onEdit, onDelete, onClose }) {
  const box = useRef(null)
  const [confirm, setConfirm] = useState(false)
  const [pos, setPos] = useState(null)

  // beside the mouse, but always inside the window
  useLayoutEffect(() => {
    const { width, height } = box.current.getBoundingClientRect()
    const fit = (at, size, room) => Math.max(8, Math.min(at, room - size - 8))
    setPos({ left: fit(menu.x, width, window.innerWidth), top: fit(menu.y, height, window.innerHeight) })
  }, [menu, confirm])

  useEffect(() => {
    box.current.querySelector('button')?.focus()
    const away = (e) => { if (!box.current?.contains(e.target)) onClose() }
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('keydown', esc)
    window.addEventListener('wheel', onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('keydown', esc)
      window.removeEventListener('wheel', onClose)
    }
  }, [onClose, confirm])

  return (
    <div ref={box} className="device-menu" role="menu" aria-label={`${menu.name || 'Device'} menu`}
      style={{ ...(pos || { left: menu.x, top: menu.y }), visibility: pos ? 'visible' : 'hidden' }}
      onContextMenu={(e) => e.preventDefault()}>
      <div className="device-menu-title">{menu.name || 'Device'}</div>
      {!confirm ? (
        <>
          <button type="button" role="menuitem" onClick={onEdit}>✏️ Edit</button>
          <button type="button" role="menuitem" className="danger" onClick={() => setConfirm(true)}>🗑️ Delete</button>
        </>
      ) : (
        <>
          <div className="device-menu-ask">Delete {menu.name || 'this device'}? Its cables go too.</div>
          <div className="row" style={{ gap: 6, padding: '4px 8px 8px' }}>
            <button type="button" className="danger-solid" onClick={onDelete}>Delete</button>
            <button type="button" onClick={onClose}>No, keep it</button>
          </div>
        </>
      )}
    </div>
  )
}
