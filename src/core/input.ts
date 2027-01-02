import type { Action, Input, Pointer } from './inputTypes'

const KEYS: Record<string, Action> = {
  ShiftLeft: 'correr', ShiftRight: 'correr', KeyQ: 'silbar', KeyE: 'usar', Enter: 'usar', Space: 'ahi', KeyF: 'latigazo', KeyM: 'mapa', Tab: 'telefono',
  Escape: 'pausa', Digit1: 'precio1', Digit2: 'precio2', Digit3: 'precio3', Digit4: 'precio4', Numpad1: 'precio1', Numpad2: 'precio2', Numpad3: 'precio3', Numpad4: 'precio4', KeyV: 'mirar',
}
const MOVES: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const PAD: Record<number, Action> = { 0: 'ahi', 1: 'latigazo', 2: 'usar', 3: 'silbar', 4: 'precio1', 5: 'precio3', 6: 'precio2', 7: 'correr', 8: 'telefono', 9: 'pausa', 10: 'correr', 12: 'mapa', 14: 'mirar', 15: 'precio4' }

const MOUSE = 0.0024
const DRAG = 0.0052
const TOUCH = 0.0062
const PAD_LOOK = 2.6
const RING = 58
const SPRINT_AT = 1.45
const KEYS_POINT = 1.3
const LOOK_POINT = 0.5
const EDGE = 0.95

const typing = (e: Event) => e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input:not([readonly]), textarea, select'))
const curve = (v: number) => { const a = Math.abs(v); return a < 0.16 ? 0 : Math.sign(v) * ((a - 0.16) / 0.84) ** 1.6 }

interface Finger { id: number; x: number; y: number }

class Controls implements Input {
  readonly look = { dx: 0, dy: 0, zoom: 0 }
  private _touch = matchMedia('(pointer: coarse)').matches
  private _enabled = true
  private _viewing = false
  private _pointing = false
  private tip = { x: 0, y: 0, down: false, hit: false }
  private finger: number | null = null
  private endedAt = 0
  private keys = new Set<string>()
  private down = new Map<Action, number>()
  private fresh = new Set<Action>()
  private padHeld = new Set<Action>()
  private padMove = { x: 0, y: 0 }
  private padAt = 0
  private stick: (Finger & { nx: number; ny: number; over: boolean }) | null = null
  private eyes: Finger[] = []
  private mouse: number | null = null
  private bound = new Map<number, Action>()
  private base = document.createElement('div')
  private knob = document.createElement('div')

  constructor(private canvas: HTMLCanvasElement) {
    canvas.style.touchAction = 'none'
    canvas.style.userSelect = 'none'
    canvas.style.setProperty('-webkit-user-select', 'none')
    this.drawStick()
    addEventListener('keydown', this.onKey)
    addEventListener('keyup', this.onKeyUp)
    canvas.addEventListener('pointerdown', this.onDown)
    addEventListener('pointermove', this.onMove, { passive: false })
    addEventListener('pointerup', this.onUp)
    addEventListener('pointercancel', this.onUp)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    // iOS ignores touch-action for pinch and bounce.
    for (const n of ['touchstart', 'touchmove', 'gesturestart']) canvas.addEventListener(n, (e) => e.preventDefault(), { passive: false })
    addEventListener('blur', this.release)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release() })
  }

  get touch() { return this._touch }
  get enabled() { return this._enabled }
  set enabled(on: boolean) {
    this._enabled = on
    if (on) return
    if (!this._viewing) this.release()
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }

  get viewing() { return this._viewing }
  set viewing(on: boolean) { if (this._viewing !== on) { this._viewing = on; this.release() } }

  get pointing() { return this._pointing }
  set pointing(on: boolean) {
    if (this._pointing === on) return
    this._pointing = on
    this.release()
    this.tip = { x: 0, y: 0, down: false, hit: false }
  }
  get pointer(): Pointer {
    const { x, y, down, hit } = this.tip
    return { x, y, down: this._enabled && (down || this.held('usar') || this.held('ahi')), hit: this._enabled && (hit || this.pressed('usar') || this.pressed('ahi')) }
  }
  private point(x: number, y: number) { this.tip.x = Math.max(-EDGE, Math.min(EDGE, x)); this.tip.y = Math.max(-EDGE, Math.min(EDGE, y)) }
  private pointAt(e: PointerEvent) { this.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2) }

  get move() {
    this.pollPad()
    if (!this._enabled) return { x: 0, y: 0 }
    let [x, y] = [this.padMove.x, this.padMove.y]
    if (this.stick) { x += this.stick.nx; y += this.stick.ny }
    for (const k of this.keys) { const m = MOVES[k]; if (m) { x += m[0]; y += m[1] } }
    const l = Math.hypot(x, y)
    return l > 1 ? { x: x / l, y: y / l } : { x, y }
  }

  held(a: Action) {
    this.pollPad()
    return this._enabled && ((this.down.get(a) ?? 0) > 0 || this.padHeld.has(a) || (a === 'correr' && !!this.stick?.over))
  }
  pressed(a: Action) { this.pollPad(); return this._enabled && this.fresh.has(a) }

  bind(el: HTMLElement, a: Action) {
    el.style.touchAction = 'none'
    el.addEventListener('pointerdown', (e) => {
      if (!this._enabled && a !== 'pausa') return
      e.preventDefault()
      e.stopPropagation()
      this.seen(e)
      this.bound.set(e.pointerId, a)
      this.press(a)
    })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  end() {
    const now = performance.now()
    if (this._pointing) {
      const { x, y } = this.move
      const step = Math.min(0.05, (now - this.endedAt) / 1000) * KEYS_POINT
      this.point(this.tip.x + x * step + this.look.dx * LOOK_POINT, this.tip.y + y * step - this.look.dy * LOOK_POINT)
      this.tip.hit = false
    }
    this.endedAt = now
    this.fresh.clear()
    this.look.dx = this.look.dy = this.look.zoom = 0
    this.padAt = 0
  }

  private press(a: Action) {
    this.down.set(a, (this.down.get(a) ?? 0) + 1)
    this.fresh.add(a)
  }
  private lift(a: Action) { this.down.set(a, Math.max(0, (this.down.get(a) ?? 0) - 1)) }
  private seen(e: PointerEvent) { this._touch = e.pointerType !== 'mouse' }

  private release = () => {
    this.keys.clear()
    this.down.clear()
    this.fresh.clear()
    this.padHeld.clear()
    this.bound.clear()
    this.padMove = { x: 0, y: 0 }
    this.stick = null
    this.eyes = []
    this.mouse = null
    this.finger = null
    this.tip.down = this.tip.hit = false
    this.showStick()
  }

  private onKey = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return
    const a = KEYS[e.code]
    if (!a && !MOVES[e.code]) return
    if (!this._enabled && a !== 'pausa') return
    if (e.code !== 'Escape') e.preventDefault()
    if (e.repeat || this.keys.has(e.code)) return
    this._touch = false
    this.keys.add(e.code)
    if (a) this.press(a)
  }
  private onKeyUp = (e: KeyboardEvent) => {
    if (!this.keys.delete(e.code)) return
    const a = KEYS[e.code]
    if (a) this.lift(a)
  }

  private onDown = (e: PointerEvent) => {
    if (!this._enabled && !this._viewing) return
    e.preventDefault()
    this.seen(e)
    if (this._pointing && this._enabled && (e.pointerType !== 'mouse' || e.button === 0)) {
      if (this.finger !== null) return
      this.finger = e.pointerId
      this.tip.down = this.tip.hit = true
      if (!document.pointerLockElement) this.pointAt(e)
    }
    if (e.pointerType === 'mouse') {
      this.mouse = e.pointerId
      if (this._enabled && e.button === 0 && !document.pointerLockElement) void Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => { /* without permission drag remains */ })
      return
    }
    if (this._pointing) return
    const f = { id: e.pointerId, x: e.clientX, y: e.clientY }
    if (this._enabled && e.clientX < innerWidth / 2 && !this.stick) { this.stick = { ...this.inside(f), nx: 0, ny: 0, over: false }; this.showStick() }
    else if (this.eyes.length < 2) this.eyes.push(f)
  }
  private inside(f: Finger): Finger { return { id: f.id, x: Math.max(RING + 14, f.x), y: Math.min(innerHeight - RING - 26, f.y) } }

  private onMove = (e: PointerEvent) => {
    if (!this._enabled && !this._viewing) return
    if (this._pointing) {
      if (document.pointerLockElement !== this.canvas) { if (e.pointerType === 'mouse' || e.pointerId === this.finger) this.pointAt(e) }
      else if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.point(this.tip.x + (e.movementX / innerWidth) * 2, this.tip.y - (e.movementY / innerHeight) * 2)
      return
    }
    if (e.pointerType === 'mouse') { this.mouseLook(e); return }
    if (this.stick?.id === e.pointerId) { this.pushStick(this.stick, e); return }
    const f = this.eyes.find((q) => q.id === e.pointerId)
    if (!f) return
    const before = this.spread()
    if (this.eyes.length === 1) { this.look.dx += (e.clientX - f.x) * TOUCH; this.look.dy += (e.clientY - f.y) * TOUCH * 0.8 }
    f.x = e.clientX
    f.y = e.clientY
    if (this.eyes.length === 2) this.look.zoom += (before - this.spread()) * 0.01
  }
  private spread() { const [a, b] = this.eyes; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }

  private mouseLook(e: PointerEvent) {
    const locked = document.pointerLockElement === this.canvas
    if (!locked && this.mouse !== e.pointerId) return
    const k = locked ? MOUSE : DRAG
    // Chrome sometimes delivers a huge jump when grabbing the pointer.
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return
    this.look.dx += e.movementX * k
    this.look.dy += e.movementY * k
  }

  private pushStick(s: NonNullable<Controls['stick']>, e: PointerEvent) {
    const [dx, dy] = [e.clientX - s.x, e.clientY - s.y]
    const d = Math.hypot(dx, dy)
    const r = Math.min(1, d / RING)
    const live = r < 0.12 ? 0 : (r - 0.12) / 0.88
    s.nx = d ? (dx / d) * live : 0
    s.ny = d ? (-dy / d) * live : 0
    s.over = d > RING * SPRINT_AT
    this.showStick()
  }

  private onUp = (e: PointerEvent) => {
    const a = this.bound.get(e.pointerId)
    if (a) { this.bound.delete(e.pointerId); this.lift(a) }
    if (this.mouse === e.pointerId) this.mouse = null
    if (this.finger === e.pointerId) { this.finger = null; this.tip.down = false }
    if (this.stick?.id === e.pointerId) { this.stick = null; this.showStick() }
    this.eyes = this.eyes.filter((f) => f.id !== e.pointerId)
  }
  private onWheel = (e: WheelEvent) => { e.preventDefault(); if (this._enabled || this._viewing) this.look.zoom += Math.max(-1, Math.min(1, e.deltaY * 0.004)) }

  private pollPad() {
    if (this.padAt || !navigator.getGamepads) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - (this.padLast || now)) / 1000)
    this.padAt = this.padLast = now
    const pad = [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard')
    if (!pad) { if (this.padHeld.size) this.padHeld.clear(); this.padMove = { x: 0, y: 0 }; return }
    this.padMove = { x: curve(pad.axes[0]), y: -curve(pad.axes[1]) }
    this.look.dx += curve(pad.axes[2]) * PAD_LOOK * dt
    this.look.dy += curve(pad.axes[3]) * PAD_LOOK * 0.7 * dt
    const on = new Set<Action>()
    pad.buttons.forEach((b, i) => { if (b.pressed && PAD[i]) on.add(PAD[i]) })
    for (const a of on) if (!this.padHeld.has(a)) this.fresh.add(a)
    this.padHeld = on
  }
  private padLast = 0

  private drawStick() {
    const ring = 'position:fixed;left:0;top:0;border-radius:50%;pointer-events:none;z-index:5;opacity:0;transition:opacity .18s;will-change:transform'
    this.base.style.cssText = `${ring};width:${RING * 2}px;height:${RING * 2}px;margin:-${RING}px;border:1.5px solid rgba(255,255,255,.5);background:radial-gradient(circle,rgba(12,16,24,.05) 40%,rgba(12,16,24,.32))`
    this.knob.style.cssText = `${ring};width:52px;height:52px;margin:-26px;background:rgba(255,255,255,.82);box-shadow:0 2px 14px rgba(0,0,0,.35)`
    document.body.append(this.base, this.knob)
  }
  private showStick() {
    const s = this.stick
    this.base.style.opacity = s ? '1' : '0'
    this.knob.style.opacity = s ? '.95' : '0'
    if (!s) return
    const k = RING * (s.over ? 1.2 : 1)
    this.base.style.transform = `translate(${s.x}px,${s.y}px)`
    this.base.style.borderColor = s.over ? 'rgba(255,196,84,.95)' : 'rgba(255,255,255,.5)'
    this.knob.style.transform = `translate(${s.x + s.nx * k}px,${s.y - s.ny * k}px)`
  }
}

export function createInput(canvas: HTMLCanvasElement): Input { return new Controls(canvas) }
