import * as THREE from 'three'
import { Kit, type P3, pintura } from '../../city/hitos/kit'
import { CELDAS, LAMINA } from '../celdas'
import { enCelda } from '../obra'
import { ACERO, NEGRO, ROJO } from '../paleta'
import { CABEZA, CUERPO, type Carne, HUESOS, type Hueso, MANDIBULA, NOMBRES } from './huesos'
import { hasta, piel } from './piel'

const { smoothstep } = THREE.MathUtils
const CARAMELO = new THREE.Color('#a8682f')
const OSCURO = new THREE.Color('#5f3417')
const CREMA = new THREE.Color('#ead9bd')
const TRUFA = new THREE.Color('#120d0c')
const PIEL = pintura('#ffffff', 0.92)

/** Pelo repetido en espejo para no salirse de la celda. */
function uvPelo(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const q = CELDAS.pelo
  const espejo = (t: number) => { const f = Math.abs(t) % 2; return 0.03 + 0.94 * (f > 1 ? 2 - f : f) }
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (q.x + espejo(p.getZ(i) * 3.4 + 4) * q.w) / LAMINA
    uv[i * 2 + 1] = 1 - (q.y + espejo((p.getY(i) + Math.abs(p.getX(i))) * 3.4) * q.h) / LAMINA
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
/** Manto de callejero: caramelo, lomo oscuro, pecho, patas, hocico y punta de cola claros. */
function manto(x: number, y: number, z: number, ny: number, out: THREE.Color) {
  const ruido = Math.sin(x * 61 + z * 23) * Math.sin(y * 47 + z * 31) * 0.5 + Math.sin(z * 90 + x * 70) * 0.15
  const cabeza = z > 0.27 && y > 0.6
  out.copy(CARAMELO).lerp(OSCURO, cabeza ? 0.35 * smoothstep(y, 0.74, 0.8) : 0.75 * smoothstep(y + ny * 0.03 + ruido * 0.025, 0.5, 0.57) * smoothstep(z, -0.42, -0.2))
  let claro = 0
  if (cabeza) {
    claro = Math.max(smoothstep(z + ruido * 0.012 - Math.max(0, y - 0.7) * 0.8, 0.408, 0.432), smoothstep(0.013 - Math.abs(x + ruido * 0.004), -0.003, 0.006) * smoothstep(z, 0.3, 0.37), smoothstep(0.655 - y, 0, 0.02))
    out.lerp(OSCURO, 0.55 * smoothstep(Math.abs(x), 0.076, 0.09))
  } else {
    claro = Math.max(smoothstep(z + ruido * 0.03 - Math.abs(x) * 0.7 - Math.max(0, 0.42 - y) * 0.2, 0.165, 0.2) * smoothstep(y, 0.3, 0.36), smoothstep(0.38 - y + ruido * 0.02 - ny * 0.05, 0.02, 0.06) * smoothstep(0.075 - Math.abs(x), 0, 0.02), smoothstep(0.1 - y + ruido * 0.03, -0.01, 0.02), smoothstep(y, 0.71, 0.73) * (z < -0.3 ? 1 : 0))
  }
  out.lerp(CREMA, Math.min(1, claro))
  if (cabeza && z > 0.482 + Math.abs(y - 0.7) * 0.25 && y > 0.683) out.copy(TRUFA)
  else if (cabeza) out.lerp(TRUFA, 0.85 * smoothstep(0.024 - Math.hypot(Math.abs(x) - 0.036, y - 0.7225, z - 0.41), 0.002, 0.012))
  if (cabeza && z > 0.4 && Math.abs(y - 0.6705) < 0.0035) out.lerp(TRUFA, 0.6)
  out.multiplyScalar(0.94 + ruido * 0.14)
}

class Armador {
  readonly k = new Kit()
  private huesos: number[] = []
  private pesos: number[] = []
  private colores: [number, THREE.Color][] = []
  private c = new THREE.Color()

  carne(l: readonly Carne[], paso: number, blando: number) {
    const g = piel(l, paso, blando)
    uvPelo(g)
    const [p, n] = [g.getAttribute('position') as THREE.BufferAttribute, g.getAttribute('normal') as THREE.BufferAttribute]
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      this.pesar(l, x, y, z)
      manto(x, y, z, n.getY(i), this.c)
      this.colores.push([this.k.vertices + i, this.c.clone()])
    }
    this.k.geo('liso', g, PIEL)
    g.dispose()
  }
  private pesar(l: readonly Carne[], x: number, y: number, z: number) {
    const cerca = new Map<Hueso, number>()
    for (const c of l) cerca.set(c.h, Math.min(cerca.get(c.h) ?? 9, hasta(c, x, y, z)))
    const orden = [...cerca].sort((a, b) => a[1] - b[1]).slice(0, 4)
    const w = orden.map(([, d]) => Math.exp(-(d - orden[0][1]) / 0.014))
    const s = w.reduce((a, b) => a + b, 0)
    for (let i = 0; i < 4; i++) { this.huesos.push(orden[i] ? NOMBRES.indexOf(orden[i][0]) : 0); this.pesos.push((w[i] ?? 0) / s) }
  }
  /** Pieza rígida pegada a un hueso. */
  suelto(h: Hueso, f: (k: Kit) => void) {
    const antes = this.k.vertices
    f(this.k)
    for (let i = antes; i < this.k.vertices; i++) { this.huesos.push(NOMBRES.indexOf(h), 0, 0, 0); this.pesos.push(1, 0, 0, 0) }
  }
  geometria(): THREE.BufferGeometry {
    const g = this.k.geometria('liso')
    const c = g.getAttribute('color') as THREE.BufferAttribute
    for (const [i, q] of this.colores) c.setXYZ(i, q.r, q.g, q.b)
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.huesos, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.pesos, 4))
    return g
  }
}

function cara(a: Armador) {
  const OJO = pintura('#1a0c06', 0.08)
  const pieza = (h: Hueso, g: THREE.BufferGeometry, p: ReturnType<typeof pintura>, at: P3, rx = 0, ry = 0) => a.suelto(h, (k) => { k.con(k.giro(...at, ry, rx), () => { k.geo('liso', enCelda(g, 'liso'), p) }); g.dispose() })
  for (const s of [-1, 1]) {
    pieza('ojos', new THREE.SphereGeometry(0.0138, 14, 10), OJO, [s * 0.0345, 0.7225, 0.4085])
    pieza('ojos', new THREE.SphereGeometry(0.0028, 6, 5), pintura('#ffffff', 0.3), [s * 0.037, 0.7285, 0.4205])
    pieza('cabeza', new THREE.SphereGeometry(0.0045, 8, 6).scale(1, 0.75, 0.6), pintura('#000000', 0.9), [s * 0.0075, 0.696, 0.5055])
  }
  const lengua = new THREE.SphereGeometry(0.014, 12, 8).scale(1, 0.25, 3)
  pieza('mandibula', lengua, pintura('#d4626b', 0.3), [0, 0.672, 0.437], -0.02)
  for (const s of [-1, 1]) pieza('mandibula', new THREE.ConeGeometry(0.0032, 0.013, 6), pintura('#f3ead6', 0.3), [s * 0.0125, 0.673, 0.458])
}
/** Collar con chapita y pañuelo rojo: tapa el empalme entre el cuello y la cabeza. */
function collar(a: Armador) {
  a.suelto('cuello', (k) => {
    k.con(k.giro(0, 0.622, 0.291, 0, 0.62), () => {
      const cinta = enCelda(new THREE.CylinderGeometry(0.0775, 0.0825, 0.034, 28, 1, true), 'tela')
      k.geo('liso', cinta, ROJO); cinta.dispose()
      const aro = enCelda(new THREE.TorusGeometry(0.079, 0.0045, 6, 28).rotateX(Math.PI / 2), 'tela')
      for (const y of [-0.017, 0.017]) k.en(0, y, 0, 0, () => { k.geo('liso', aro, ROJO) })
      aro.dispose()
    })
    const punta = new THREE.PlaneGeometry(0.13, 0.12, 8, 6)
    const p = punta.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 0.12; const x = p.getX(i) * (1 - t * 0.94); p.setXYZ(i, x, 0.612 - t * 0.115, 0.372 + 0.012 * Math.sin(t * 3) + t * 0.004 - x * x * 7 + Math.sin(x * 90) * 0.0025 * t) }
    punta.computeVertexNormals(); enCelda(punta, 'tela'); k.geo('liso', punta, ROJO); punta.dispose()
    const chapa = enCelda(new THREE.CylinderGeometry(0.013, 0.013, 0.003, 16).rotateX(Math.PI / 2), 'metal')
    k.en(0.03, 0.583, 0.383, 0.3, () => { k.geo('liso', chapa, ACERO) }); chapa.dispose()
  })
}
function unas(a: Armador) {
  for (const [h, s, z] of [['manoI', 1, 0.19], ['manoD', -1, 0.19], ['pataI', 1, -0.221], ['pataD', -1, -0.221]] as const) for (const d of [-1, 0, 1]) a.suelto(h, (k) => {
    const g = enCelda(new THREE.ConeGeometry(0.0035, 0.014, 6).rotateX(Math.PI / 2 + 0.5), 'liso')
    k.en(s * (z > 0 ? 0.083 : 0.086) + d * 0.0185, 0.0125, z - Math.abs(d) * 0.009, 0, () => { k.geo('liso', g, NEGRO) }); g.dispose()
  })
}

export function crearCuerpo(material: THREE.Material): { malla: THREE.SkinnedMesh; huesos: Record<Hueso, THREE.Bone> } {
  const a = new Armador()
  a.carne(CUERPO, 0.0125, 0.075); a.carne(CABEZA, 0.0072, 0.03); a.carne(MANDIBULA, 0.0065, 0.02)
  cara(a); collar(a); unas(a)
  const huesos = Object.fromEntries(NOMBRES.map((n) => { const b = new THREE.Bone(); b.name = n; return [n, b] })) as Record<Hueso, THREE.Bone>
  for (const n of NOMBRES) {
    const [padre, p] = HUESOS[n]
    const q: P3 = padre ? HUESOS[padre][1] : [0, 0, 0]
    huesos[n].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2])
    if (padre) huesos[padre].add(huesos[n])
  }
  const malla = new THREE.SkinnedMesh(a.geometria(), material)
  malla.add(huesos.cadera)
  malla.updateMatrixWorld(true)
  malla.bind(new THREE.Skeleton(NOMBRES.map((n) => huesos[n])))
  malla.castShadow = malla.receiveShadow = true
  malla.frustumCulled = false
  return { malla, huesos }
}
