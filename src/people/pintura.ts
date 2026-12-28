import * as THREE from 'three'
import { BEARDS, HAIRS, MARKS, type Persona, isWoman } from '../persona'
import { seeded } from '../rules'

const { smoothstep: ease } = THREE.MathUtils
/** The average color in cara.webp. Change it with that file. */
export const FACE_SKIN = '#966442'

type Pen = CanvasRenderingContext2D
type Spot = readonly [u: number, v: number]
const LIPS = [0.5, 0.404, 0.051, 0.0165] as const
const path = (g: Pen, points: readonly Spot[]) => { g.beginPath(); for (const [u, v] of points) g.lineTo(u, v); g.closePath() }
const both = (half: readonly Spot[]): Spot[] => [...half, ...half.map(([u, v]): Spot => [1 - u, v]).reverse()]
const FULL = both([[0.305, 0.31], [0.333, 0.31], [0.35, 0.395], [0.41, 0.4], [0.44, 0.376], [0.5, 0.37]]).concat([[0.7, 0.43], [0.63, 0.515], [0.56, 0.55], [0.44, 0.55], [0.37, 0.515], [0.3, 0.43]])
const TASH = both([[0.428, 0.42], [0.436, 0.386], [0.47, 0.371], [0.5, 0.374]]).concat([[0.56, 0.405], [0.5, 0.392], [0.44, 0.405]])
const CHIN = both([[0.425, 0.43], [0.434, 0.385], [0.47, 0.371], [0.5, 0.374]]).concat([[0.578, 0.47], [0.565, 0.535], [0.5, 0.548], [0.435, 0.535], [0.422, 0.47]])
const SIDES: readonly Spot[] = [[-0.1, -0.1], [0.37, -0.1], [0.37, 0.15], [0.342, 0.21], [0.335, 0.3], [0.318, 0.335], [0.297, 0.34], [0.287, 0.305], [0.268, 0.292], [0.24, 0.296], [0.213, 0.32], [0.2, 0.39], [0.165, 0.45], [-0.1, 0.45]]
const HIGH_SIDES: readonly Spot[] = [[-0.1, 0.1], [0.1, 0.1], [0.19, 0.15], [0.26, 0.215], [0.3, 0.26], [0.308, 0.3], [0.3, 0.325], ...SIDES.slice(7)]
const SHORT_SIDES: readonly Spot[] = [...SIDES.slice(0, 3), [0.345, 0.19], [0.322, 0.24], [0.305, 0.292], ...SIDES.slice(8)]
/** The back of the head in the texture: the top is in the middle, the ears are near u 0.45 and 0.75. */
const NAPE: readonly (readonly Spot[])[] = [[[0.2, 0.815], [0.27, 0.815], [0.33, 0.85], [0.38, 0.89], [0.41, 0.94], [0.42, 1], [0.2, 1]], [[1, 0.815], [0.93, 0.83], [0.85, 0.86], [0.8, 0.9], [0.775, 0.95], [0.77, 1], [1, 1]]]

export class Mask {
  readonly texture: THREE.CanvasTexture
  private g: Pen

  constructor(size: number) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    this.g = c.getContext('2d')!
    this.texture = new THREE.CanvasTexture(c)
    this.texture.flipY = false
    this.texture.anisotropy = 4
  }

  draw(p: Persona, brows: number) {
    const { g } = this, size = g.canvas.width, style = HAIRS[p.hair], r = seeded(17)
    g.setTransform(size, 0, 0, size, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = '#f00'
    g.fillRect(0, 0, 1, 1)
    g.fillStyle = '#000'
    path(g, [[0, 0.585], [0.12, 0.585], [0.197, 0.63], [0.197, 1], [0, 1]])
    g.fill()
    g.beginPath(); g.ellipse(0.193, 0.717, 0.06, 0.055, 0, 0, 7); g.fill()
    g.fillStyle = 'rgba(0,0,0,.45)'
    g.beginPath(); g.ellipse(...LIPS, 0, 0, 7); g.fill()
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = '#00f'
    g.beginPath(); g.arc(0.1885, 0.7155, 0.0175, 0, 7); g.fill()
    g.lineCap = 'round'

    const hairs = (area: readonly Spot[], count: number, alpha: number, long: number, thick: number, sway = 0.4) => {
      const [us, vs] = [area.map(([u]) => u), area.map(([, v]) => v)]
      const [u0, v0, u1, v1] = [Math.max(0, Math.min(...us)), Math.max(0, Math.min(...vs)), Math.min(1, Math.max(...us)), Math.min(1, Math.max(...vs))]
      const shape = new Path2D()
      for (const [u, v] of area) shape.lineTo(u, v)
      g.lineWidth = thick
      g.strokeStyle = `rgba(0,255,0,${alpha})`
      g.beginPath()
      for (let i = 0; i < count; i++) {
        const u = u0 + r() * (u1 - u0), v = v0 + r() * (v1 - v0)
        if (Math.hypot((u - LIPS[0]) / LIPS[2], (v - LIPS[1]) / LIPS[3]) < 1.02) continue
        const [ju, jv] = [u + (r() - 0.5) * 0.014, v + (r() - 0.5) * 0.014]
        if (!g.isPointInPath(shape, ju * size, jv * size)) continue
        g.moveTo(u, v)
        g.lineTo(u + (r() - 0.5) * long * sway + (u - 0.5) * long * 0.4, v + long * (0.6 + r() * 0.5))
        if (i % 40 === 39) { g.stroke(); g.beginPath() }
      }
      g.stroke()
    }

    if (style !== 'bald') {
      const thin = style === 'buzz' || style === 'mohawk', half = style === 'halfbald'
      const sides = half ? HIGH_SIDES : isWoman(p) ? SHORT_SIDES : SIDES
      for (const flip of [1, -1]) {
        g.save()
        if (flip < 0) { g.translate(1, 0); g.scale(-1, 1) }
        path(g, sides)
        g.fillStyle = `rgba(0,255,0,${thin || half ? 0.62 : 0.8})`
        g.fill()
        g.restore()
      }
      g.fillStyle = `rgba(0,255,0,${thin || half ? 0.62 : 1})`
      if (half) for (const area of NAPE) { path(g, area); g.fill() }
      if (half) for (const area of NAPE) hairs(area, 2600, 0.4, 0.011, 0.0016, 1)
      else {
        g.fillRect(0.255, 0.69, 0.745, 0.31)
        g.fillRect(0.2, 0.77, 0.055, 0.23)
      }
      for (const area of [sides, sides.map(([u, v]): Spot => [1 - u, v])]) hairs(area, 2600, 0.5, 0.022, 0.0018)
      if (thin) hairs([[0.2, 0.69], [1, 0.69], [1, 1], [0.2, 1]], 3600, 0.4, 0.008, 0.0016, 1)
    }
    const kind = BEARDS[p.beard]
    if (kind === 'stubble') hairs(FULL, 5200, 0.42, 0.0035, 0.0015, 1)
    if (kind === 'moustache') hairs(TASH, 1500, 0.6, 0.011, 0.0018, 0.8)
    if (kind === 'goatee') { hairs(CHIN, 3600, 0.55, 0.013, 0.0018); hairs(FULL, 1800, 0.25, 0.0035, 0.0015, 1) }
    if (kind === 'full') hairs(FULL, 9000, 0.6, 0.014, 0.0019)
    this.brows(1 + 0.75 * brows, r)
    this.texture.needsUpdate = true
  }

  private brows(thick: number, r: () => number) {
    const { g } = this
    g.strokeStyle = 'rgba(0,255,0,.62)'
    g.lineWidth = 0.0016
    g.beginPath()
    for (const side of [-1, 1]) for (let i = 0; i < 260; i++) {
      const k = r(), at = 0.024 + 0.094 * k
      const arch = 0.2525 - 0.0135 * Math.sin(Math.min(1, k * 1.35) * Math.PI * 0.62) + 0.011 * ease(k, 0.6, 1)
      const tall = 0.0062 * thick * (1 - 0.65 * ease(k, 0.45, 1)) * ease(k, -0.12, 0.14)
      const v = arch + (r() - 0.5) * 2 * tall
      g.moveTo(0.5 + side * at, v)
      g.lineTo(0.5 + side * (at + 0.007 + r() * 0.005), v - 0.004 * (1 - k * 1.6))
    }
    g.stroke()
  }
}

export class Paint {
  readonly texture: THREE.CanvasTexture
  private g: Pen

  constructor(private clean: THREE.Texture, size: number) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    this.g = c.getContext('2d')!
    this.texture = new THREE.CanvasTexture(c)
    this.texture.flipY = false
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = 4
  }

  draw(p: Persona) {
    const { g } = this
    g.resetTransform()
    g.drawImage(this.clean.image as HTMLImageElement, 0, 0, g.canvas.width, g.canvas.height)
    g.scale(g.canvas.width, g.canvas.height)
    g.lineCap = 'round'
    if (isWoman(p)) this.makeup()
    g.globalCompositeOperation = 'multiply'
    if (MARKS[p.mark] === 'freckles') this.freckles()
    if (MARKS[p.mark] === 'mole') this.mole()
    if (MARKS[p.mark] === 'wrinkles') this.wrinkles()
    g.globalCompositeOperation = 'source-over'
    if (MARKS[p.mark] === 'scar') this.scar()
    this.texture.needsUpdate = true
  }

  private makeup() {
    this.eachSide((g) => {
      const glow = (u: number, v: number, size: number, color: string, alpha: string) => {
        const soft = g.createRadialGradient(u, v, 0, u, v, size)
        soft.addColorStop(0.2, color + alpha)
        soft.addColorStop(1, `${color}00`)
        g.fillStyle = soft
        g.fillRect(Math.max(0, u - size), v - size, size * 2, size * 2)
      }
      glow(0.13, 0.37, 0.085, FACE_SKIN, 'd8')
      glow(0.052, 0.404, 0.013, FACE_SKIN, 'f0')
      glow(0.105, 0.34, 0.05, '#b8503c', '48')
      glow(0.004, 0.25, 0.034, FACE_SKIN, 'a0')
      glow(0.075, 0.262, 0.036, '#7a3f34', '44')
      g.fillStyle = '#1c0f0c'
      path(g, [[0.041, 0.2795], [0.05, 0.271], [0.064, 0.2665], [0.08, 0.2675], [0.095, 0.2715], [0.118, 0.266], [0.104, 0.281], [0.092, 0.2785], [0.078, 0.2735], [0.064, 0.2725], [0.052, 0.2755]])
      g.fill()
      g.strokeStyle = '#1c0f0c'
      g.lineWidth = 0.0013
      g.beginPath()
      for (const [u, v, du, dv] of [[0.062, 0.268, 0.001, -0.007], [0.071, 0.267, 0.003, -0.008], [0.08, 0.268, 0.006, -0.009], [0.088, 0.27, 0.009, -0.009], [0.095, 0.273, 0.012, -0.008]]) { g.moveTo(u, v); g.quadraticCurveTo(u + du * 0.3, v + dv * 0.7, u + du, v + dv) }
      g.stroke()
      g.lineWidth = 0.0014
      g.strokeStyle = 'rgba(40,20,16,.55)'
      g.beginPath(); g.moveTo(0.098, 0.284); g.quadraticCurveTo(0.078, 0.2975, 0.056, 0.292); g.stroke()
    })
    const { g } = this
    g.fillStyle = 'rgba(190,62,72,.62)'
    path(g, both([[0.455, 0.4035], [0.472, 0.3945], [0.489, 0.3895], [0.5, 0.392]]).concat([[0.53, 0.4155], [0.515, 0.4205], [0.5, 0.4215], [0.485, 0.4205], [0.47, 0.4155]]))
    g.fill()
    g.strokeStyle = 'rgba(92,26,30,.6)'
    g.lineWidth = 0.0016
    g.beginPath(); g.moveTo(0.46, 0.4035); g.quadraticCurveTo(0.5, 0.4065, 0.54, 0.4035); g.stroke()
    g.fillStyle = 'rgba(255,205,196,.28)'
    g.beginPath(); g.ellipse(0.5, 0.413, 0.016, 0.0028, 0, 0, 7); g.fill()
  }

  private freckles() {
    const { g } = this, r = seeded(29)
    for (let i = 0; i < 210; i++) {
      const across = (r() + r() - 1) * 0.135, v = 0.322 + (r() + r() - 1) * 0.035 + Math.abs(across) * 0.1
      g.fillStyle = `rgba(105,48,22,${0.3 + r() * 0.4})`
      g.beginPath(); g.ellipse(0.5 + across, v, 0.0011 + r() * 0.0013, 0.0011 + r() * 0.0011, 0, 0, 7); g.fill()
    }
  }

  private mole() {
    const { g } = this
    for (const [size, alpha] of [[0.0052, 0.35], [0.0038, 0.95]]) {
      g.fillStyle = `rgba(60,30,20,${alpha})`
      g.beginPath(); g.arc(0.558, 0.378, size, 0, 7); g.fill()
    }
  }

  private wrinkles() {
    const fold = (g: Pen, thick: number, [x0, y0, x1, y1, x2, y2]: readonly number[]) => {
      for (const [wide, alpha] of [[4.5, 0.12], [2.6, 0.16], [1.2, 0.26]]) {
        g.fillStyle = `rgba(92,48,30,${alpha})`
        const [dx, dy] = [y2 - y0, x0 - x2].map((d) => d / Math.hypot(x2 - x0, y2 - y0) * thick * wide)
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1 + dx, y1 + dy, x2, y2); g.quadraticCurveTo(x1 - dx, y1 - dy, x0, y0); g.fill()
      }
    }
    for (const [v, long] of [[0.178, 0.085], [0.196, 0.1], [0.214, 0.085]]) fold(this.g, 0.0018, [0.5 - long, v + 0.003, 0.5, v - 0.004, 0.5 + long, v + 0.002])
    this.eachSide((g) => {
      fold(g, 0.002, [0.011, 0.232, 0.006, 0.248, 0.01, 0.264])
      for (const [y, end] of [[0.276, 0.264], [0.283, 0.284], [0.29, 0.303]]) fold(g, 0.0014, [0.114, y, 0.128, (y + end) / 2, 0.143, end])
      fold(g, 0.002, [0.038, 0.297, 0.068, 0.327, 0.1, 0.302])
      fold(g, 0.0032, [0.03, 0.342, 0.06, 0.348, 0.07, 0.4])
      fold(g, 0.0022, [0.054, 0.408, 0.064, 0.425, 0.054, 0.446])
    })
  }

  private scar() {
    const { g } = this
    const cut = (color: string, wide: number) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.moveTo(0.602, 0.3); g.quadraticCurveTo(0.588, 0.34, 0.594, 0.382); g.stroke() }
    cut('rgba(96,46,32,.4)', 0.0095)
    cut('rgba(190,120,96,.95)', 0.0042)
    g.strokeStyle = 'rgba(84,34,24,.5)'
    g.lineWidth = 0.0016
    for (let i = 0; i < 4; i++) { const v = 0.314 + i * 0.018; g.beginPath(); g.moveTo(0.582, v + 0.002); g.lineTo(0.605, v - 0.002); g.stroke() }
  }

  private eachSide(paint: (g: Pen) => void) {
    for (const side of [-1, 1]) {
      this.g.save()
      this.g.translate(0.5, 0)
      this.g.scale(side, 1)
      paint(this.g)
      this.g.restore()
    }
  }
}
