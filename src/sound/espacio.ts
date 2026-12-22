import type { Muestra } from './banco'
import { type Bus, ganancia, type Mezcla } from './mezcla'

/** `yaw` 0 faces +z, like the rest of the game: right is (-cos, sin). */
export interface Oyente { x: number; z: number; yaw: number; altura: number }
export interface Lugar { dist: number; pan: number; gan: number; corte: number; eco: number }

const CERCA = 4
/** Pan, level, brightness and echo of a point in the world. Writes into `s` to avoid garbage on every frame. */
export function ubicar(o: Oyente, x: number, z: number, s: Lugar, cerca = CERCA): Lugar {
  const dx = x - o.x, dz = z - o.z, plano = Math.hypot(dx, dz), d = Math.hypot(plano, Math.max(0, o.altura - 2))
  const lado = plano > 0.01 ? (-dx * Math.cos(o.yaw) + dz * Math.sin(o.yaw)) / Math.max(plano, 2.5) : 0
  const frente = plano > 0.01 ? (dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw)) / Math.max(plano, 2.5) : 0
  s.dist = d
  s.pan = lado * 0.82
  s.gan = d < cerca ? 1 : (cerca / d) ** 1.15
  s.corte = Math.max(420, 17000 / (1 + (d / 38) ** 1.25)) * (1 - 0.35 * Math.max(0, -frente))
  // Far away, more wall than direct sound arrives.
  s.eco = Math.min(0.9, 0.14 + d / 85)
  return s
}

export interface Tiro { gan: number; pan?: number; corte?: number; eco?: number; tono?: number; demora?: number }
interface Canal { entrada: GainNode; filtro: BiquadFilterNode; pan: StereoPannerNode; eco: GainNode; fuente: AudioBufferSourceNode | null; fin: number; peso: number }

/** Fixed channels per bus. If none is free the weakest one is turned off, with a short ramp. */
export class Pileta {
  private readonly canales: Canal[]
  constructor(private readonly m: Mezcla, bus: Bus, n: number) {
    const { ctx } = m
    this.canales = Array.from({ length: n }, () => {
      const pan = ctx.createStereoPanner(), filtro = ctx.createBiquadFilter(), entrada = ganancia(ctx, 0, filtro), eco = ganancia(ctx, 0, m.eco)
      filtro.type = 'lowpass'
      filtro.Q.value = 0.5
      filtro.connect(pan).connect(m.bus[bus])
      filtro.connect(eco)
      return { entrada, filtro, pan, eco, fuente: null, fin: 0, peso: 0 }
    })
  }
  tirar(mu: Muestra | undefined, tiro: Tiro) {
    if (!mu || tiro.gan < 0.002) return
    const { ctx } = this.m, ahora = ctx.currentTime, tono = tiro.tono ?? 1, dur = mu.buffer.duration / tono
    let c = this.canales[0]
    for (const k of this.canales) { if (k.fin <= ahora) { c = k; break } if (k.peso * (k.fin - ahora) < c.peso * (c.fin - ahora)) c = k }
    let t = ahora + (tiro.demora ?? 0)
    if (c.fuente && c.fin > ahora) {
      c.entrada.gain.cancelScheduledValues(ahora)
      c.entrada.gain.setTargetAtTime(0, ahora, 0.003)
      c.fuente.stop(ahora + 0.02)
      t = Math.max(t, ahora + 0.021)
    }
    c.entrada.gain.setValueAtTime(tiro.gan, t)
    c.pan.pan.setValueAtTime(tiro.pan ?? 0, t)
    c.filtro.frequency.setValueAtTime(tiro.corte ?? 18000, t)
    c.eco.gain.setValueAtTime(tiro.eco ?? 0, t)
    const f = ctx.createBufferSource()
    f.buffer = mu.buffer
    f.playbackRate.value = tono
    f.connect(c.entrada)
    f.start(t)
    f.onended = () => { f.disconnect(); if (c.fuente === f) c.fuente = null }
    c.fuente = f
    c.fin = t + dur
    c.peso = tiro.gan
  }
}
