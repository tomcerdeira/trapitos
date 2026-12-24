import * as THREE from 'three'
import { type P3, V } from '../city/hitos/kit'
import { seeded } from '../rules'
import { cajon, cono, cubierta, silla } from './muebles'
import type { Obra } from './obra'
import { AMARILLO, BLANCO, CELESTE, CRUDO, MADERA } from './paleta'
import type { Sitio } from './sitio'

const CONOS = [0, 1, 3, 4]
const AL_CORDON = 0.24
const CINTA_ANCHO = 0.07
const CINTA_LARGO = 1.1

function cinta(o: Obra, a: P3, b: P3, cuelga: number) {
  const largo = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const vueltas = Math.max(1, Math.round(largo / CINTA_LARGO))
  for (let k = 0; k < vueltas; k++) {
    const g = new THREE.PlaneGeometry(1, 1, 12, 1)
    const q = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < q.count; i++) {
      const t = (k + q.getX(i) + 0.5) / vueltas
      const giro = Math.sin(t * Math.PI * 3) * 0.55
      const e = q.getY(i) * CINTA_ANCHO
      q.setXYZ(i, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - cuelga * 4 * t * (1 - t) + e * Math.cos(giro), a[2] + (b[2] - a[2]) * t + e * Math.sin(giro))
    }
    g.computeVertexNormals()
    const dorso = g.clone()
    const ix = dorso.index!
    for (let i = 0; i < ix.count; i += 3) { const v = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, v) }
    dorso.computeVertexNormals()
    o.pieza(g, 'cinta', CRUDO).pieza(dorso, 'cinta', CRUDO)
  }
}

const PINTADO = 1.6
/** Painted curb: sits 4 mm above the real one and follows its profile. */
function pintarCordon(o: Obra, [x0, x1]: readonly [number, number]) {
  const n = Math.max(1, Math.round((x1 - x0) / PINTADO))
  const perfil = [[0.172, 0.0035], [0.028, 0.0045], [-0.0045, -0.029], [-0.022, -0.146]] as const
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n]
    for (let k = 0; k < 3; k++) {
      const [p, q] = [perfil[k], perfil[k + 1]]
      const g = new THREE.BufferGeometry()
      const normal = V(0, p[0] - q[0], p[1] - q[1]).normalize()
      g.setAttribute('position', new THREE.Float32BufferAttribute([b, p[1], p[0], a, p[1], p[0], a, q[1], q[0], b, q[1], q[0]], 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [0, normal.y, -Math.abs(normal.z)]), 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute([1, 1, 0, 1, 0, 0, 1, 0], 2))
      g.setIndex([0, 2, 1, 0, 3, 2])
      o.pieza(g, 'cordon', CRUDO, [0, 0, 0], [0, k / 3, 1, (k + 1) / 3])
    }
  }
}

function reservado(o: Obra, x: number) {
  silla(o, x, 0.42, 0, BLANCO)
  o.en(x, 0.452, 0.42, 0, () => { o.caja(0.5, 0.375, 0.014, 'madera', MADERA, [0, 0.185, 0]).pieza(new THREE.PlaneGeometry(0.496, 0.371), 'reservado', CRUDO, [0, 0.185, 0.008]).pieza(new THREE.PlaneGeometry(0.496, 0.371), 'reservado', CRUDO, [0, 0.185, -0.008, Math.PI]) }, -0.24)
}

export function hacerConos(o: Obra, nivel: number, s: Sitio) {
  const puestos = s.conos.slice(0, CONOS[nivel])
  const c = s.centro.conos
  puestos.forEach((x, i) => {
    cono(o, x, 0, AL_CORDON, i * 1.3 + 0.2)
    o.cano([x, 0.51, AL_CORDON], [x, 0.77, AL_CORDON], 0.007, MADERA)
    for (const k of [-1, 0, 1]) o.caja(0.18, 0.04, 0.006, 'tela', k ? CELESTE : BLANCO, [x + 0.09, 0.7 + k * 0.04, AL_CORDON])
    o.bola(0.016, 'liso', AMARILLO, [x + 0.09, 0.7, AL_CORDON], 1, 6)
  })
  if (c === null || nivel < 2) return
  reservado(o, c + 0.6)
  if (nivel < 3) return
  pintarCordon(o, s.pintado)
  const r = seeded(41)
  cajon(o, c - 0.6, 0, 0.38, 0.05, r, null)
  cajon(o, c - 0.58, 0.25, 0.39, -0.06, r, 'naranja')
  cajon(o, c - 0.02, 0, 0.36, 0.1, r, 'tomate')
  cajon(o, c - 0.95 - 0.35, 0, 0.4, 1.45, r, 'lechuga')
  cubierta(o, c + 1.25, 0, 0.39, 0)
  cono(o, c + 1.25, 0.03, 0.39, 0.6)
  cinta(o, [c + 0.8, 0.66, 0.5], [c + 1.25, 0.5, 0.42], 0.05)
  cinta(o, [c - 0.55, 0.47, 0.22], [c + 0.4, 0.67, 0.5], 0.09)
}
