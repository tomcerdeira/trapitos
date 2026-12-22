import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Kit, type P2, type P3, type Pintura, V } from '../city/hitos/kit'
import { CELDAS, LAMINA, type NombreCelda } from './celdas'

export type Lugar = readonly [x: number, y: number, z: number, ry?: number, rx?: number, rz?: number]
const MARGEN = 3

/** Remaps a part's 0 to 1 UVs into its cell on the sheet. `parte` uses a piece: u0, v0, u1, v1. */
export function enCelda(g: THREE.BufferGeometry, celda: NombreCelda, parte: readonly [number, number, number, number] = [0, 0, 1, 1]): THREE.BufferGeometry {
  const c = CELDAS[celda]
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    const u = parte[0] + (parte[2] - parte[0]) * Math.min(1, Math.max(0, uv.getX(i)))
    const v = parte[1] + (parte[3] - parte[1]) * Math.min(1, Math.max(0, uv.getY(i)))
    uv.setXY(i, (c.x + MARGEN + u * (c.w - MARGEN * 2)) / LAMINA, 1 - (c.y + MARGEN + (1 - v) * (c.h - MARGEN * 2)) / LAMINA)
  }
  return g
}

/** Part by part: `solido` receives light, `fuego` glows by itself, by day and without power. */
export class Obra {
  readonly solido = new Kit()
  readonly fuego = new Kit()

  pieza(g: THREE.BufferGeometry, celda: NombreCelda, p: Pintura, at: Lugar = [0, 0, 0], parte?: readonly [number, number, number, number]): this {
    const [x, y, z, ry = 0, rx = 0, rz = 0] = at
    this.solido.con(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), () => { this.solido.geo('liso', enCelda(g, celda, parte), p) })
    g.dispose()
    return this
  }
  en(x: number, y: number, z: number, ry: number, f: () => void, rx = 0, rz = 0): this {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
    this.solido.con(m, () => this.fuego.con(m, f))
    return this
  }
  /** Box with chamfered edges: `canto` 0 leaves it sharp. */
  caja(w: number, h: number, d: number, celda: NombreCelda, p: Pintura, at: Lugar, canto = 0, parte?: readonly [number, number, number, number]): this {
    return this.pieza(canto ? new RoundedBoxGeometry(w, h, d, 1, canto) : new THREE.BoxGeometry(w, h, d), celda, p, at, parte)
  }
  /** Flat two-sided sheet, front toward +z. */
  hoja(w: number, h: number, celda: NombreCelda, p: Pintura, at: Lugar, dorso: NombreCelda = celda): this {
    const [x, y, z, ry = 0, rx = 0, rz = 0] = at
    return this.en(x, y, z, ry, () => { this.pieza(new THREE.PlaneGeometry(w, h), celda, p, [0, 0, 0.001]).pieza(new THREE.PlaneGeometry(w, h), dorso, p, [0, 0, -0.001, Math.PI]) }, rx, rz)
  }
  cano(a: P3, b: P3, r: number, p: Pintura, celda: NombreCelda = 'liso', r1 = r, lados = 8, tapas = true): this {
    const [p0, p1] = [V(...a), V(...b)]
    const d = p1.clone().sub(p0)
    const l = d.length()
    const g = new THREE.CylinderGeometry(r1, r, l, lados, 1, !tapas).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l || 1)))
    return this.pieza(g, celda, p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])
  }
  curva(pts: readonly P3[], r: number, p: Pintura, celda: NombreCelda = 'liso', pasos = 12, lados = 6, cerrada = false): this {
    return this.pieza(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(...q)), cerrada), pasos, r, lados, cerrada), celda, p)
  }
  torno(perfil: readonly P2[], lados: number, celda: NombreCelda, p: Pintura, at: Lugar): this {
    return this.pieza(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), lados), celda, p, at)
  }
  bola(r: number, celda: NombreCelda, p: Pintura, at: Lugar, achata = 1, lados = 10): this {
    return this.pieza(new THREE.SphereGeometry(r, lados, Math.ceil(lados * 0.7)).scale(1, achata, 1), celda, p, at)
  }
  /** Something that emits its own light. Color goes from 0 to 1 and the material multiplies it. */
  arde(g: THREE.BufferGeometry, p: Pintura, at: Lugar = [0, 0, 0]): this {
    const [x, y, z, ry = 0, rx = 0, rz = 0] = at
    this.fuego.con(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), () => { this.fuego.geo('liso', g, p) })
    g.dispose()
    return this
  }
}
