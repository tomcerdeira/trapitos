export const ROOM_URL: string = import.meta.env.VITE_ROOM_URL || (import.meta.env.DEV ? 'ws://127.0.0.1:3000/rooms' : '')
const HEARTBEAT_MS = 4000
const JOIN_TIMEOUT_MS = 8000
const RECONNECT_TIMEOUT_MS = 30_000
const SNAPSHOT_TYPE = 1
const SNAPSHOT_PLAYER_BYTES = 10

export interface Position { seat: number; x: number; z: number; heading: number; connected: boolean }
interface Joined { type: 'joined'; room_id: string; seat: number; token: string; capacity: number; half_length: number; half_width: number }
export type Looks = [seat: number, look: string][]
export type Team = 0 | 1
export interface MatchState {
  type: 'match'
  phase: 'countdown' | 'play' | 'over'
  ends_in_ms: number
  winner: Team | null
  score: [number, number]
  corner_half_length: number
  corners: { x: number; owner: Team | null; taker: Team | null; progress: number }[]
  players: { seat: number; team: Team; down: boolean }[]
}
export interface Struck { type: 'struck'; seat: number; by: number; fell: boolean }
type Message = MatchState | Struck | { type: 'swing'; seat: number } | Joined | { type: 'looks'; looks: Looks } | { type: 'state'; players: Position[] } | { type: 'whistle'; seat: number } | { type: 'pong' }
export type Action = { type: 'move'; x: number; z: number } | { type: 'whistle' | 'ping' | 'leave' | 'start' | 'hit' }

function decodeSnapshot(data: ArrayBuffer, identity: Joined | null): Message | null {
  const count = (data.byteLength - 1) / SNAPSHOT_PLAYER_BYTES
  if (!identity || !Number.isInteger(count) || count < 1 || count > identity.capacity) return null
  const view = new DataView(data)
  if (view.getUint8(0) !== SNAPSHOT_TYPE) return null
  const players: Position[] = []
  const seats = new Set<number>()
  for (let offset = 1; offset < data.byteLength; offset += SNAPSHOT_PLAYER_BYTES) {
    const seat = view.getUint8(offset)
    const connected = view.getUint8(offset + 1)
    if (seat >= identity.capacity || seats.has(seat) || connected > 1) return null
    seats.add(seat)
    players.push({
      seat,
      connected: connected === 1,
      x: view.getInt32(offset + 2, true) / 1000,
      z: view.getInt16(offset + 6, true) / 1000,
      heading: view.getInt16(offset + 8, true) / 1000,
    })
  }
  return seats.has(identity.seat) ? { type: 'state', players } : null
}

async function askTicket(): Promise<string | null> {
  const answer = await fetch('/api/auth/room')
  if ([401, 402, 409].includes(answer.status)) return null
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  return (await answer.json() as { ticket: string }).ticket
}

export function connectRoom(invite: string | null, receive: (message: Message) => void, status: (label: string) => void, logIn: () => void) {
  let socket: WebSocket | null = null
  let identity: Joined | null = null
  let deadline = performance.now() + JOIN_TIMEOUT_MS
  let left = false
  let timer = 0

  const send = (message: Action) => {
    if (socket?.readyState === WebSocket.OPEN && identity) socket.send(JSON.stringify(message))
  }

  function dropped(code: number) {
    clearInterval(timer)
    if (left) return
    if (code === 4409) return status('La sala está llena')
    if (code === 4404 || code === 4400) return status('Esta sala ya cerró')
    if (code === 4429) return status('Hay muchas salas abiertas')
    if (code === 4410) return status('Entraste desde otro lugar')
    if (performance.now() >= deadline) return status('No se pudo conectar')
    status('Volviendo a conectar')
    timer = window.setTimeout(connect, 1500)
  }

  async function connect() {
    if (left) return
    let ticket: string | null = null
    if (!identity) {
      try { ticket = await askTicket() } catch (e) {
        console.error('No ticket for the room', e)
        return dropped(1006)
      }
      if (left) return
      if (!ticket) return logIn()
    }
    const ws = new WebSocket(ROOM_URL)
    ws.binaryType = 'arraybuffer'
    socket = ws
    let last = performance.now()
    ws.onopen = () => {
      const hello = identity ? { type: 'resume', room_id: identity.room_id, token: identity.token }
        : invite === null ? { type: 'create', ticket } : { type: 'join', room_id: invite, ticket }
      ws.send(JSON.stringify(hello))
    }
    ws.onmessage = e => {
      last = performance.now()
      const message: Message | null = typeof e.data === 'string' ? JSON.parse(e.data) : decodeSnapshot(e.data, identity)
      if (!message) return ws.close(4400)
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
    socket?.close()
  }
  void connect()
  addEventListener('pagehide', leave)
  addEventListener('pageshow', e => { if (e.persisted) location.reload() })
  document.addEventListener('visibilitychange', () => { if (document.hidden) send({ type: 'move', x: 0, z: 0 }) })
  return { send, leave }
}
