import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactFlow, {
  Background, Controls, MiniMap, Panel, ReactFlowProvider, addEdge, useEdgesState, useNodesState,
  useReactFlow,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { DeviceAPI, TopologyAPI } from '../services/api'
import ConnectionLine from './ConnectionLine'
import DevicePalette, { DEVICE_DRAG_TYPE, PALETTE } from './DevicePalette'
import DeviceNode, { PORTS } from './DeviceNode'
import DeviceMenu from './DeviceMenu'
import { useDeviceTooltip } from './DeviceTooltip'
import PacketEnvelope from './PacketEnvelope'

function toNode(n) {
  return {
    id: String(n.id),
    type: 'device',
    position: { x: n.x, y: n.y },
    data: { name: n.name, type: n.type, status: n.status, hostname: n.hostname },
  }
}

const shortHandle = (iface) => (iface || '')
  .replace('GigabitEthernet', 'Gi').replace('FastEthernet', 'Fa') || null

// pc/phone/printer/server carry the SAME port name on both sides (a single
// "eth0" NIC drawn twice for easy cabling) - the bottom dot's real DOM id
// carries a "__b" suffix (see DeviceNode.jsx) so React Flow can tell them apart
const isSymmetricPort = (type, name) => {
  const p = PORTS[type] || PORTS.pc
  return p.top.includes(name) && p.bottom.includes(name)
}

// point a symmetric port toward whichever side the other end of the cable is
// on, so the line never has to loop back over the node to reach it
const sideFor = (name, type, myY, otherY) =>
  isSymmetricPort(type, name) && myY < otherY ? `${name}__b` : name

function toEdge(e, nodeById) {
  const src = nodeById.get(String(e.source))
  const tgt = nodeById.get(String(e.target))
  const sourceShort = shortHandle(e.source_interface)
  const targetShort = shortHandle(e.target_interface)
  return {
    id: String(e.id),
    source: String(e.source),
    target: String(e.target),
    sourceHandle: src && tgt && sourceShort ? sideFor(sourceShort, src.type, src.y, tgt.y) : sourceShort,
    targetHandle: src && tgt && targetShort ? sideFor(targetShort, tgt.type, tgt.y, src.y) : targetShort,
    type: 'connection',
    data: {
      link_type: e.link_type,
      source_interface: e.source_interface,
      target_interface: e.target_interface,
    },
  }
}

/** picking/onPick: clicks choose packet-test devices; trip/onTripDone: the
 *  envelope to animate; notice: text shown on top of the map. */
export default function TopologyCanvas(props) {
  return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>
}

function Canvas({
  onGraphChange, picking = false, onPick, trip, onTripDone, notice, showInterfaces = true,
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const edgeTypes = useMemo(() => ({ connection: ConnectionLine }), [])
  const nodeTypes = useMemo(() => ({ device: DeviceNode }), [])

  // right-click menu of a device: { id, name, x, y } | null
  const [menu, setMenu] = useState(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const { handlers: hoverHandlers, tooltip } = useDeviceTooltip(picking || !!menu)
  const navigate = useNavigate()
  const reloadRef = useRef(null)
  const typeById = useRef(new Map())   // device id -> device type, for new cables
  const { screenToFlowPosition } = useReactFlow()
  const wrapper = useRef(null)

  // the device bar (V opens / closes it); the choice is remembered in this browser
  const [paletteOpen, setPaletteOpen] = useState(() => {
    try { return localStorage.getItem('devicePalette') === 'open' } catch { return false }
  })
  const togglePalette = () => {
    try { localStorage.setItem('devicePalette', paletteOpen ? 'closed' : 'open') } catch { /* storage blocked */ }
    setPaletteOpen(!paletteOpen)
  }

  const removeById = useCallback(async (edgeId, meta = {}) => {
    const a = meta.a || '?'
    const b = meta.b || '?'
    if (!confirm(`Delete this cable?\n${a}  —  ${b}`)) return
    try {
      await TopologyAPI.removeLink(Number(edgeId))
      setEdges((eds) => eds.filter((x) => x.id !== String(edgeId)))
      reloadRef.current?.()
    } catch (e) {
      alert(e.response?.data?.detail || 'Could not delete the cable')
    }
  }, [setEdges])

  const reload = useCallback(() => {
    TopologyAPI.graph().then((r) => {
      setNodes(r.data.nodes.map(toNode))
      typeById.current = new Map(r.data.nodes.map((n) => [String(n.id), n.type]))
      const nodeById = new Map(r.data.nodes.map((n) => [String(n.id), { type: n.type, y: n.y }]))
      const buildEdges = () => r.data.edges.map((e) => {
        const edge = toEdge(e, nodeById)
        edge.data.onDelete = () =>
          removeById(edge.id, { a: e.source_interface, b: e.target_interface })
        return edge
      })
      // on a cold load the device nodes (and their ports) haven't painted yet -
      // attaching edges to them one frame too early makes React Flow anchor the
      // very first render at the wrong spot (fixed as soon as anything else
      // causes a re-render, which is why a manual refresh "fixes" it). Wait two
      // frames so the nodes are on screen before the cables are drawn.
      requestAnimationFrame(() => requestAnimationFrame(() => setEdges(buildEdges())))
      onGraphChange?.(r.data)
    })
  }, [setNodes, setEdges, onGraphChange, removeById])

  reloadRef.current = reload
  useEffect(() => { reload() }, [reload])

  const expand = (h) => {
    if (!h) return ''
    // "__b" marks the bottom twin of a port that also exists on top (pc,
    // phone, printer, server) - same physical interface, just a second dot
    const base = h.replace(/__b$/, '')
    if (base.startsWith('Gi')) return 'GigabitEthernet' + base.slice(2)
    if (base.startsWith('Fa')) return 'FastEthernet' + base.slice(2)
    return base
  }

  const onConnect = useCallback(async (params) => {
    // the port you dragged from / to is taken from the handle you used
    const a_interface = expand(params.sourceHandle) ||
      prompt('Source interface', 'GigabitEthernet0/0') || ''
    if (a_interface === null) return
    const b_interface = expand(params.targetHandle) ||
      prompt('Target interface', 'GigabitEthernet0/1') || ''
    // router/switch to router/switch is always an access (blue) cable;
    // anything else still asks
    const infra = ['router', 'switch']
    const bothInfra = [params.source, params.target]
      .every((id) => infra.includes(typeById.current.get(String(id))))
    const link_type = bothInfra ? 'access'
      : confirm('Trunk link? (OK = trunk, Cancel = access)') ? 'trunk' : 'access'
    try {
      await TopologyAPI.addLink({
        a_device_id: Number(params.source), b_device_id: Number(params.target),
        a_interface, b_interface, link_type,
      })
      setEdges((eds) => addEdge(
        { ...params, type: 'connection',
          data: { link_type, source_interface: a_interface, target_interface: b_interface } },
        eds,
      ))
      reload()
    } catch (e) {
      alert(e.response?.data?.detail || 'Could not create link')
    }
  }, [setEdges, reload])

  // a device from the bar lands, centred, where it is dropped, named after its
  // type (Router, Switch, PC ...) and without a hostname - double-click to change
  const addDevice = useCallback(async (type, point) => {
    const item = PALETTE.find((p) => p.type === type)
    if (!item) return
    let at = point
    if (!at) {      // clicked: the middle of what is on screen
      const r = wrapper.current.getBoundingClientRect()
      at = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    const pos = screenToFlowPosition(at)
    try {
      await DeviceAPI.create({
        name: item.label, hostname: '', device_type: type,
        pos_x: Math.round(pos.x - 65), pos_y: Math.round(pos.y - 28),
      })
      reload()
    } catch (e) {
      alert(e.response?.data?.detail || 'Could not add the device')
    }
  }, [screenToFlowPosition, reload])

  const onDragOver = useCallback((e) => {
    if (!e.dataTransfer.types.includes(DEVICE_DRAG_TYPE)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  const onDrop = useCallback((e) => {
    const type = e.dataTransfer.getData(DEVICE_DRAG_TYPE)
    if (!type) return
    e.preventDefault()
    addDevice(type, { x: e.clientX, y: e.clientY })
  }, [addDevice])

  const onNodeDragStop = useCallback((_, node) => {
    TopologyAPI.move(Number(node.id), node.position.x, node.position.y)
  }, [])

  // double-click a device -> Device Management with its edit form open
  const lastPick = useRef(0)
  const onNodeClick = useCallback((_, node) => {
    if (!picking) return
    lastPick.current = Date.now()
    onPick?.({ id: Number(node.id), ...node.data })
  }, [picking, onPick])

  const onNodeDoubleClick = useCallback((_, node) => {
    // a fast second click while choosing packet devices is not an edit
    if (picking || Date.now() - lastPick.current < 600) return
    navigate(`/devices?edit=${node.id}`)
  }, [navigate, picking])

  const onNodeContextMenu = useCallback((e, node) => {
    e.preventDefault()
    setMenu({ id: node.id, name: node.data?.name, x: e.clientX, y: e.clientY })
  }, [])

  const deleteDevice = async () => {
    const { id } = menu
    setMenu(null)
    try {
      await DeviceAPI.remove(Number(id))
      reload()
    } catch (e) {
      alert(e.response?.data?.detail || 'Could not delete the device')
    }
  }

  const onEdgesDelete = useCallback((deleted) => {
    deleted.forEach((e) => TopologyAPI.removeLink(Number(e.id)).catch(() => {}))
  }, [])

  const onEdgeDoubleClick = useCallback((_, edge) => {
    removeById(edge.id, {
      a: edge.data?.source_interface, b: edge.data?.target_interface,
    })
  }, [removeById])

  return (
    <div ref={wrapper} style={{ height: '70vh', border: '1px solid var(--border)', borderRadius: 12 }}>
      <ReactFlow
        nodes={nodes} edges={edges}
        onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
        onConnect={onConnect} onNodeDragStop={onNodeDragStop} onEdgesDelete={onEdgesDelete}
        onEdgeDoubleClick={onEdgeDoubleClick} onNodeDoubleClick={onNodeDoubleClick}
        onNodeClick={onNodeClick} zoomOnDoubleClick={false} {...hoverHandlers}
        onDragOver={onDragOver} onDrop={onDrop} onNodeContextMenu={onNodeContextMenu}
        className={`${picking ? 'picking' : ''} ${showInterfaces ? '' : 'hide-interfaces'}`}
        edgeTypes={edgeTypes} nodeTypes={nodeTypes} connectionMode="loose"
        fitView deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="var(--grid-dot)" gap={18} />
        <MiniMap pannable zoomable style={{ background: 'var(--bg)' }}
          nodeColor="var(--minimap-node)" maskColor="var(--minimap-mask)" />
        <Controls />
        <PacketEnvelope trip={trip} onDone={onTripDone} />
        <Panel position="top-center" className="top-dock">
          {paletteOpen && <DevicePalette onAdd={(type) => addDevice(type)} />}
          <button type="button" className={`palette-toggle nodrag nopan${paletteOpen ? ' open' : ''}`}
            onClick={togglePalette} title={paletteOpen ? 'Hide the devices' : 'Show the devices to add'}
            aria-label={paletteOpen ? 'Hide the devices' : 'Show the devices to add'} aria-expanded={paletteOpen}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.6"
                strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {notice && <div className="map-notice">{notice}</div>}
        </Panel>
      </ReactFlow>
      {tooltip}
      {menu && (
        <DeviceMenu menu={menu} onClose={closeMenu} onDelete={deleteDevice}
          onEdit={() => navigate(`/devices?edit=${menu.id}`)} />
      )}
    </div>
  )
}
