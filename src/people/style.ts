import * as THREE from 'three'
import { mesh, sheet, tinted } from './malla'
import { seeded } from '../rules'
import { makeCap } from './sombreros'

const { lerp, smoothstep } = THREE.MathUtils

function coiled() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const r = seeded(21)
  g.fillStyle = '#1d120e'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const l = 20 + r() * r() * 52
    g.strokeStyle = `rgb(${l * 1.2},${l * 0.82},${l * 0.68})`
    g.lineWidth = 0.6 + r()
    const x = r() * 320 - 32
    for (const wrap of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + wrap, -4); g.quadraticCurveTo(x + wrap + 8 * (r() - 0.5), 128, x + wrap + 6 * (r() - 0.5), 260); g.stroke() }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const BUN = { at: new THREE.Vector3(0, 0.176, -0.07), size: 0.058, lean: -0.62 }
/** Hair twisted into a bun: three ropes that spiral up to the middle. */
function bun() {
  return sheet(36, 16, (i, j) => {
    const [a, k] = [i / 36 * Math.PI * 2, j / 16]
    const low = k * Math.PI
    const rope = Math.abs(Math.cos((a * 3 + k * 10.5) / 2))
    const r = BUN.size * (0.9 + 0.15 * rope ** 0.7) * (1 - 0.2 * smoothstep(1 - k, 0.82, 1))
    return { at: new THREE.Vector3(Math.sin(a) * Math.sin(low) * r, -Math.cos(low) * r * 0.84, Math.cos(a) * Math.sin(low) * r), uv: [i / 12 + k * 1.6, k * 1.2] }
  }, true)
}

function ribbon(): THREE.BufferGeometry[] {
  const ring = sheet(40, 6, (i, j) => {
    const [a, b] = [i / 40 * Math.PI * 2, j / 6 * Math.PI * 2]
    const r = 0.04 + 0.0035 * Math.sin(a * 9)
    const thick = 0.0085 + 0.0018 * Math.sin(a * 13 + b)
    return { at: new THREE.Vector3(Math.sin(a) * (r + Math.cos(b) * thick), -0.041 + Math.sin(b) * thick * 0.9, Math.cos(a) * (r + Math.cos(b) * thick)), uv: [0, 0] }
  }, true)
  const loop = (side: number) => sheet(14, 5, (i, j) => {
    const [a, s] = [i / 14 * Math.PI * 2, j / 5 * 2 - 1]
    const reach = (1 - Math.cos(a)) / 2
    return { at: new THREE.Vector3(side * reach * 0.044, -0.036 + Math.sin(a) * 0.011 * reach + s * (0.004 + 0.012 * reach) * 0.8, -0.049 - 0.006 * reach + Math.sin(a) * 0.006 + s * 0.003), uv: [0, 0] }
  })
  const tail = (side: number) => sheet(2, 7, (i, j) => {
    const k = j / 7
    return { at: new THREE.Vector3(side * (0.004 + k * 0.022) + (i - 1) * (0.004 + 0.005 * k), -0.04 - k * 0.062 + (j === 7 ? Math.abs(i - 1) * -0.007 : 0), -0.051 - 0.012 * Math.sin(k * 3) + (i - 1) * 0.002), uv: [0, 0] }
  })
  const knot = new THREE.SphereGeometry(0.0085, 12, 8).scale(1, 1.1, 0.8).translate(0, -0.036, -0.053)
  return [ring, loop(1), loop(-1), tail(1), tail(-1), knot].map((g) => tinted(g, '#ffffff'))
}

export function hair() {
  const g = new THREE.Group()
  const strands = new THREE.MeshPhysicalMaterial({ map: coiled(), roughness: 0.55, specularIntensity: 0.4 })
  const satin = new THREE.MeshStandardMaterial({ color: '#7a1a2b', roughness: 0.48, side: THREE.DoubleSide })
  const gold = new THREE.MeshStandardMaterial({ color: '#d0a452', metalness: 0.88, roughness: 0.24 })
  const top = new THREE.Group().add(mesh([bun()], strands), mesh(ribbon(), satin))
  top.position.copy(BUN.at)
  top.rotation.x = BUN.lean
  const hoops = [-1, 1].map((side) => new THREE.TorusGeometry(0.021, 0.0015, 6, 24).rotateY(side * 0.65).translate(0.089 * side, 0.024, 0.021))
  g.add(top, mesh(hoops, gold))
  return g
}

const HEAD = { at: new THREE.Vector3(0, 0.134, 0.018), x: 0.103, y: 0.09, z: 0.121 }
export function rivalCap() {
  const skin = (turn: number, up: number, lift: number) => {
    const [a, e] = [turn * Math.PI / 180, up * Math.PI / 180]
    return new THREE.Vector3(Math.sin(a) * Math.cos(e) * (HEAD.x + lift), Math.sin(e) * (HEAD.y + lift), Math.cos(a) * Math.cos(e) * (HEAD.z + lift))
  }
  const rim = (turn: number) => lerp(-6, 4, Math.abs(turn) / 180)
  const cap = makeCap({ cloth: '#1d2637', thread: '#c4683c', under: '#2a2c2e', word: 'BARRIO' }, { skin, rim, long: 0.066 })
  cap.rotation.y = Math.PI
  cap.position.copy(HEAD.at)
  const g = new THREE.Group()
  g.matrixAutoUpdate = false
  g.add(cap)
  return g
}

export function tattoo(map: THREE.Texture) {
  const canvas = document.createElement('canvas')
  const image = map.image as HTMLImageElement | ImageBitmap
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  ctx.scale(canvas.width / 512, canvas.height / 512)
  ctx.lineJoin = 'round'
  for (const [x, y, size, turn] of [[337, 132, 5.5, 0.1], [346, 142, 7.5, -0.15], [357, 149, 4.5, 0.25]]) {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + turn
      const r = i % 2 ? size * 0.42 : size
      ctx.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(38, 56, 62, 0.42)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(24, 40, 48, 0.78)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  map.image = canvas
  map.needsUpdate = true
}
