import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Kit, type P2, type P3, type Pintura, V } from '../city/hitos/kit'
import { CELDAS, LAMINA, type NombreCelda } from './celdas'

type Lugar = readonly [x: number, y: number, z: number, ry?: number, rx?: number, rz?: number]
const MARGEN = 3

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

/** Smooth sheet over rows of points: columns go right and rows go up when seen from its front. */
export function lamina(filas: readonly (readonly P3[])[], dorso = false): THREE.BufferGeometry {
  const [n, m] = [filas.length, filas[0].length]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(filas.flat(2), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(filas.flatMap((q, i) => q.flatMap((_, j) => [j / (m - 1), i / (n - 1)])), 2))
  const ix: number[] = []
  for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) { const v = i * m + j; const w = v - m; ix.push(...(dorso ? [w - 1, v, w, w - 1, v - 1, v] : [w - 1, w, v, w - 1, v, v - 1])) }
  g.setIndex(ix)
  g.computeVertexNormals()
  const nor = g.getAttribute('normal')
  for (let i = 0; i < n; i++) {
    const [a, b] = [i * m, i * m + m - 1]
    if (Math.hypot(...[0, 1, 2].map((e) => filas[i][0][e] - filas[i][m - 1][e])) > 1e-5) continue
    const q = V(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize()
    for (const k of [a, b]) nor.setXYZ(k, q.x, q.y, q.z)
  }
  return g
}
/** Soft flat bar along a curve. `medidas` gives the width along x and the thickness across it at each point. */
export function fleje(eje: readonly P3[], medidas: readonly P2[], pasos: number, lados = 8): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(eje.map((q) => V(...q)))
  const filas = Array.from({ length: pasos + 1 }, (_, i): P3[] => {
    const t = i / pasos
    const [q, d] = [curva.getPoint(t), curva.getTangent(t)]
    const u = V(1, 0, 0).addScaledVector(d, -d.x).normalize()
    const v = d.clone().cross(u)
    const e = Math.min(medidas.length - 1.001, t * (medidas.length - 1))
    const [a, b] = [0, 1].map((k) => THREE.MathUtils.lerp(medidas[Math.floor(e)][k], medidas[Math.floor(e) + 1][k], e % 1) / 2)
    return Array.from({ length: lados + 1 }, (__, j): P3 => {
      const w = ((j % lados) / lados) * Math.PI * 2 + Math.PI / lados
      const [c, s] = [Math.cos(w), Math.sin(w)]
      return q.clone().addScaledVector(u, Math.sign(c) * Math.abs(c) ** 0.6 * a).addScaledVector(v, Math.sign(s) * Math.abs(s) ** 0.6 * b).toArray()
    })
  })
  return lamina(filas)
}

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
  caja(w: number, h: number, d: number, celda: NombreCelda, p: Pintura, at: Lugar, canto = 0, parte?: readonly [number, number, number, number]): this {
    return this.pieza(canto ? new RoundedBoxGeometry(w, h, d, 1, canto) : new THREE.BoxGeometry(w, h, d), celda, p, at, parte)
  }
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
  arde(g: THREE.BufferGeometry, p: Pintura, at: Lugar = [0, 0, 0]): this {
    const [x, y, z, ry = 0, rx = 0, rz = 0] = at
    this.fuego.con(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), () => { this.fuego.geo('liso', g, p) })
    g.dispose()
    return this
  }
}
