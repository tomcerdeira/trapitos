import '@fontsource-variable/archivo/standard.css'
import '@fontsource-variable/archivo/standard-italic.css'
import * as THREE from 'three'
import { conBrillo } from '../city/hitos/materiales'
import { inked, SCALE, sent } from '../core/drawn'
import { seeded } from '../rules'
import { CELDAS, type Celda, LAMINA, type NombreCelda } from './celdas'
import { DIBUJOS } from './dibujos'

const LADO = LAMINA * SCALE
const FINO = LADO / 2
const K = SCALE / 2
const nombres = Object.keys(CELDAS) as NombreCelda[]
const lienzo = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; return c }

function pintar(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0)
  nombres.forEach((n, i) => {
    const q = CELDAS[n]
    g.save()
    g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip()
    g.translate(q.x, q.y)
    DIBUJOS[n](g, q.w, q.h, seeded(i * 97 + 5))
    g.restore()
  })
}

function relieves(color: HTMLCanvasElement, normal: THREE.DataTexture, aspero: THREE.DataTexture) {
  const chico = lienzo(FINO)
  const g = chico.getContext('2d', { willReadFrequently: true })!
  g.drawImage(color, 0, 0, FINO, FINO)
  const px = g.getImageData(0, 0, FINO, FINO).data
  const [n, a] = [normal.image.data as Uint8Array, aspero.image.data as Uint8Array]
  const alto = (x: number, y: number) => px[(y * FINO + x) * 4 + 1] / 255
  for (const c of Object.values(CELDAS)) celda(c, alto, n, a)
  normal.needsUpdate = aspero.needsUpdate = true
}
function celda(c: Celda, alto: (x: number, y: number) => number, n: Uint8Array, a: Uint8Array) {
  const [x0, y0, x1, y1] = [c.x * K, c.y * K, (c.x + c.w) * K - 1, (c.y + c.h) * K - 1]
  const relieve = c.relieve * SCALE
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = alto(x, y)
    const dx = (alto(Math.max(x0, x - 1), y) - alto(Math.min(x1, x + 1), y)) * relieve
    const dy = (alto(x, Math.min(y1, y + 1)) - alto(x, Math.max(y0, y - 1))) * relieve
    const l = 127 / Math.hypot(dx, dy, 1)
    // The texture is uploaded without flipping: row 0 is v = 1
    const k = ((FINO - 1 - y) * FINO + x) * 4
    n[k] = 128 + dx * l; n[k + 1] = 128 + dy * l; n[k + 2] = 128 + l; n[k + 3] = 255
    a[k] = a[k + 1] = 255 * Math.min(1, Math.max(0.05, c.aspero[0] + (h - 0.5) * c.aspero[1])); a[k + 2] = a[k + 3] = 255
  }
}
function datos(): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array(FINO * FINO * 4), FINO, FINO)
  Object.assign(t, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8 })
  return t
}

/** Single material for the stall. Uses the same program as the stones of the famous places: compiles nothing new. */
export function crearLamina(): THREE.MeshStandardMaterial {
  const c = lienzo(LADO)
  const [map, normalMap, roughnessMap] = [new THREE.CanvasTexture(c), datos(), datos()]
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  inked(['900 20px "Archivo Variable"', 'italic 900 20px "Archivo Variable"'], () => { pintar(c); relieves(c, normalMap, roughnessMap); map.needsUpdate = true }, () => { for (const t of [map, normalMap, roughnessMap]) sent(t) })
  return conBrillo(new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap, roughnessMap, roughness: 1, metalness: 1 }), 'v')
}
