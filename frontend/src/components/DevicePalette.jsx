// the device bar on top of the topology map (like Packet Tracer): drag a device
// onto the map, or click it to drop it in the middle of the view
export const DEVICE_DRAG_TYPE = 'application/x-sna-device'

const blue = { light: '#7cc4f2', mid: '#2b86c9', dark: '#17507d' }
const grey = { light: '#e2e8f0', mid: '#94a3b8', dark: '#475569' }

const icons = {
  router: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      <path d="M4 14v12c0 5 9 9 20 9s20-4 20-9V14" fill={blue.mid} stroke={blue.dark} strokeWidth="1.5" />
      <ellipse cx="24" cy="14" rx="20" ry="8.5" fill={blue.light} stroke={blue.dark} strokeWidth="1.5" />
      <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M14 10.5l8 5M34 17.5l-8-5M34 10.5l-8 5M14 17.5l8-5" />
      </g>
      <g fill="#fff"><path d="M12 9l4 .3-2 3zM36 19l-4-.3 2-3zM36 9l-4 .3 2 3zM12 19l4-.3-2-3z" /></g>
    </svg>
  ),
  switch: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      <path d="M3 18h42v12H3z" fill={blue.mid} stroke={blue.dark} strokeWidth="1.5" />
      <path d="M3 18l7-8h35l-7 8z" fill={blue.light} stroke={blue.dark} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M38 18l7-8v12l-7 8z" fill={blue.dark} stroke={blue.dark} strokeWidth="1.5" strokeLinejoin="round" />
      <g stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none">
        <path d="M14 12.5h12M24 10.5l2 2-2 2M33 15.5H21M23 13.5l-2 2 2 2" />
      </g>
      <g fill="#fff">{[8, 13, 18, 23, 28, 33].map((x) => <rect key={x} x={x} y="22" width="3" height="3" rx=".5" />)}</g>
    </svg>
  ),
  pc: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      <rect x="7" y="3" width="34" height="24" rx="2" fill={grey.light} stroke={grey.dark} strokeWidth="1.5" />
      <rect x="10" y="6" width="28" height="18" fill={blue.mid} />
      <path d="M10 6h28L22 24H10z" fill={blue.light} opacity=".45" />
      <path d="M20 27h8l2 6H18z" fill={grey.mid} stroke={grey.dark} strokeWidth="1.2" />
      <rect x="12" y="33" width="24" height="4" rx="1.5" fill={grey.light} stroke={grey.dark} strokeWidth="1.2" />
    </svg>
  ),
  ip_phone: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      <path d="M9 30l4-18h26l4 18z" fill={grey.light} stroke={grey.dark} strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="23" y="15" width="12" height="7" rx="1" fill={blue.mid} />
      <g fill={grey.dark}>{[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={24 + c * 4} y={24 + r * 2.4} width="2.6" height="1.6" rx=".4" />)))}</g>
      <path d="M8 13c0-5 3-8 6-8h1c2 0 3 1 3 3v19c0 2-1 3-3 3h-1c-3 0-6-3-6-8z"
        fill={blue.dark} stroke="#0b2f4a" strokeWidth="1.2" />
    </svg>
  ),
  printer: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      <rect x="14" y="3" width="20" height="11" fill="#fff" stroke={grey.dark} strokeWidth="1.3" />
      <rect x="5" y="12" width="38" height="17" rx="3" fill={grey.light} stroke={grey.dark} strokeWidth="1.5" />
      <rect x="9" y="16" width="6" height="2.5" rx="1" fill={blue.mid} />
      <rect x="12" y="25" width="24" height="12" fill="#fff" stroke={grey.dark} strokeWidth="1.3" />
      <path d="M16 29h16M16 32h12" stroke={grey.mid} strokeWidth="1.3" />
    </svg>
  ),
  server: (
    <svg viewBox="0 0 48 40" width="48" height="40">
      {[3, 15, 27].map((y) => (
        <g key={y}>
          <rect x="9" y={y} width="30" height="10" rx="2" fill={grey.light} stroke={grey.dark} strokeWidth="1.4" />
          <circle cx="14" cy={y + 5} r="1.8" fill="#22c55e" />
          <path d={`M20 ${y + 5}h14`} stroke={grey.mid} strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  ),
}

export const PALETTE = [
  { type: 'router', label: 'Router' },
  { type: 'switch', label: 'Switch' },
  { type: 'pc', label: 'PC' },
  { type: 'ip_phone', label: 'IP Phone' },
  { type: 'printer', label: 'Printer' },
  { type: 'server', label: 'Server' },
]

export default function DevicePalette({ onAdd }) {
  return (
    <div className="device-palette nodrag nopan" role="toolbar" aria-label="Devices">
      {PALETTE.map((item) => (
        <button key={item.type} type="button" className="palette-item" draggable
          title={`Drag a ${item.label} onto the map (or click)`}
          onDragStart={(e) => {
            e.dataTransfer.setData(DEVICE_DRAG_TYPE, item.type)
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => onAdd(item.type)}>
          {icons[item.type]}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  )
}
