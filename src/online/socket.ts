export const ROOM_URL: string = import.meta.env.VITE_ROOM_URL || (import.meta.env.DEV ? 'ws://127.0.0.1:3000/rooms' : '')
const HEARTBEAT_MS = 4000
const JOIN_TIMEOUT_MS = 8000
const RECONNECT_TIMEOUT_MS = 30_000

export interface Position { seat: number; x: number; z: number; heading: number; connected: boolean }
interface Joined { type: 'joined'; room_id: string; seat: number; token: string; capacity: number; half_length: number; half_width: number }
type Message = Joined | { type: 'state'; players: Position[] } | { type: 'whistle'; seat: number } | { type: 'pong' }
type Action = { type: 'move'; x: number; z: number } | { type: 'whistle' | 'ping' | 'leave' }

export function connectRoom(invite: string | null, receive: (message: Message) => void, status: (label: string) => void) {
  let socket: WebSocket
  let identity: Joined | null = null
  let deadline = performance.now() + JOIN_TIMEOUT_MS
  let left = false
  let timer = 0

  const send = (message: Action) => {
    if (socket.readyState === WebSocket.OPEN && identity) socket.send(JSON.stringify(message))
  }

  function dropped(code: number) {
    clearInterval(timer)
    if (left) return
    if (code === 4409) return status('La sala está llena')
    if (code === 4404 || code === 4400) return status('Esta sala ya cerró')
    if (code === 4429) return status('Hay muchas salas abiertas')
    if (code === 4410 || performance.now() >= deadline) return status('No se pudo conectar')
    status('Volviendo a conectar')
    timer = window.setTimeout(connect, 1500)
  }

  function connect() {
    if (left) return
    const ws = new WebSocket(ROOM_URL)
    socket = ws
    let last = performance.now()
    ws.onopen = () => {
      const hello = identity ? { type: 'resume', room_id: identity.room_id, token: identity.token }
        : invite === null ? { type: 'create' } : { type: 'join', room_id: invite }
      ws.send(JSON.stringify(hello))
    }
    ws.onmessage = e => {
      last = performance.now()
      const message: Message = JSON.parse(e.data)
      if (message.type === 'joined') identity = message
      deadline = last + RECONNECT_TIMEOUT_MS
      receive(message)
    }
    ws.onclose = e => dropped(e.code)
    timer = window.setInterval(() => {
      if (performance.now() - last < HEARTBEAT_MS * 2) return send({ type: 'ping' })
      ws.onopen = ws.onmessage = ws.onclose = null
      ws.close()
      dropped(1006)
    }, HEARTBEAT_MS)
  }
  const leave = () => {
    if (left) return
    left = true
    clearInterval(timer)
    send({ type: 'leave' })
    socket.close()
  }
  connect()
  addEventListener('pagehide', leave)
  addEventListener('pageshow', e => { if (e.persisted) location.reload() })
  document.addEventListener('visibilitychange', () => { if (document.hidden) send({ type: 'move', x: 0, z: 0 }) })
  return { send, leave }
}
