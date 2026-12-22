import * as THREE from 'three'
import { Kit, type P2, pintura } from '../hitos/kit'
import { NIVEL, materialEspuma } from './agua'
import { ORILLAS } from './costa'

interface Linea { ciudad: boolean; pts: P2[]; nor: P2[]; largo: number[] }

function lineas(): Linea[] {
  return ORILLAS.map(([ciudad, ...xz]) => {
    const pts: P2[] = Array.from({ length: xz.length / 2 }, (_, i) => [xz[i * 2], xz[i * 2 + 1]])
    const lado = pts.slice(1).map((b, i) => { const [dx, dz] = [b[0] - pts[i][0], b[1] - pts[i][1]]; const l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l, l] })
    const nor = pts.map((_, i): P2 => { const a = lado[Math.max(0, i - 1)]; const b = lado[Math.min(lado.length - 1, i)]; const l = Math.max(0.6, Math.hypot(a[0] + b[0], a[1] + b[1])); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] })
    const largo = [0]
    lado.forEach((s) => largo.push(largo[largo.length - 1] + s[2]))
    return { ciudad: ciudad === 1, pts, nor, largo }
  })
}

const PIEDRA = pintura('#a39d90', 1)
const TALUD = pintura('#6d6554', 1)
const CIMA = pintura('#b9b3a6', 1)
/** Profile [toward the water, height] of the city seawall and the opposite embankment. */
const MURO: P2[] = [[-0.5, -0.2], [-0.5, 0.95], [0, 0.95], [0.05, 0.8], [0.35, NIVEL - 1.5]]
const BARRANCA: P2[] = [[-2, 0], [0, -0.2], [5, NIVEL - 1]]

function perfilar(k: Kit, l: Linea) {
  const perfil = l.ciudad ? MURO : BARRANCA
  for (let i = 0; i < l.pts.length - 1; i++) for (let j = 0; j < perfil.length - 1; j++) {
    const at = (q: number, [d, y]: P2): [number, number, number] => [l.pts[q][0] + l.nor[q][0] * d, y, l.pts[q][1] + l.nor[q][1] * d]
    const p = l.ciudad ? (j < 3 ? CIMA : PIEDRA) : TALUD
    k.quad(l.ciudad ? 'concrete' : 'plaster', at(i, perfil[j]), at(i + 1, perfil[j]), at(i + 1, perfil[j + 1]), at(i, perfil[j + 1]), p)
  }
}

function espuma(todas: Linea[]): THREE.Mesh {
  const [p, t, ix]: number[][] = [[], [], []]
  for (const l of todas) l.pts.forEach(([x, z], i) => {
    const base = p.length / 3
    for (const d of [0.2, 16]) { p.push(x + l.nor[i][0] * d, NIVEL + 0.06, z + l.nor[i][1] * d); t.push(d, l.largo[i]) }
    if (i) ix.push(base - 2, base, base + 1, base - 2, base + 1, base - 1)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(ix)
  const o = new THREE.Mesh(g, materialEspuma())
  return o
}

/** Seawall, embankment and foam along the whole coast. */
export function crearOrilla(): THREE.Object3D {
  const todas = lineas()
  const k = new Kit()
  for (const l of todas) perfilar(k, l)
  const g = new THREE.Group()
  g.name = 'orilla'
  for (const c of k.claves) { const o = k.objeto(c); (o.material as THREE.Material).side = THREE.FrontSide; o.castShadow = false; g.add(o) }
  g.add(espuma(todas))
  return g
}
