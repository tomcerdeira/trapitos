import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { type Kit, type P2, type P3, V, pintura } from './kit'
import { FOCO, GRANITO, HIERRO, PASTO } from './paleta'
import { type Bandera, banderaQuieta, banderasVivas, cerco, inscripcion, mastil, mata, mitad } from './plaza'
import type { Hito } from './sitios'

const TONO = '#fdfdfb'
const CAL = pintura(TONO, 0.95)
/** Average of the slabs and their hairlines. */
const CAL_LEJOS = pintura(new THREE.Color(TONO).multiplyScalar(0.97), 0.95)
const JUNTA = pintura('#d3cec2', 1)
const JUNTA_FUERTE = pintura('#8d877b', 1)
const GRABADO = pintura('#5f594f', 1)
const HUECO = pintura('#26241f', 0.9)
const DERRAME = pintura('#cfcabd', 0.9)
const PISO = pintura('#83868b', 1)
const PISO_CLARO = pintura('#cbc9c2', 1)
const REJA = pintura('#a9adac', 0.45, 0.5)
const TIERRA = pintura('#4a3b2c', 1)
const PLACA = pintura('#d8d6cf', 0.6)
const LAMPARA = pintura('#f4f3ee', 0.4, 0, '#fff4dc', 9)
const SUELO = 0.2
const BASE = 3.4
const HOMBRO = 1.75
const ALTO = 63
const PUNTA = 67.5
const HILADAS = 48
const medio = (y: number) => BASE + ((HOMBRO - BASE) * (y - SUELO)) / (ALTO - SUELO)
const hilada = (i: number) => SUELO + ((ALTO - SUELO) * i) / HILADAS
const cuatro = (k: Kit, f: (q: number) => void) => { for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => f(q)) }
const cara = (e: number) => (x: number, y: number): P3 => [x, y, medio(y) + e]
/** Even cream light on the shaft; the tip stays dark. */
const luzFuste = (_x: number, y: number, _z: number, ny: number) => (ny > 0.2 ? 0.16 : 0.95 + 0.55 * Math.exp(-y / 9) - y / 260)
const luzLetras = (_x: number, y: number) => 0.9 * Math.exp(-y / 3.5)
const LUZ = '#fff0cd'

const franja = (k: Kit, y0: number, y1: number, e: number, p = CAL) => {
  const [a, b] = [medio(y0), medio(y1)]
  k.quad('liso', [-a - e, y0, a + e], [a + e, y0, a + e], [b + e, y1, b + e], [-b - e, y1, b + e], p)
}
const INCLINA = Math.atan2(HOMBRO - 0.2, PUNTA - ALTO)
function punta(k: Kit) {
  cuatro(k, () => {
    k.quad('liso', [-HOMBRO, ALTO, HOMBRO], [HOMBRO, ALTO, HOMBRO], [0.2, PUNTA, 0.2], [-0.2, PUNTA, 0.2], CAL)
    k.con(new THREE.Matrix4().makeRotationX(-INCLINA).setPosition(0, ALTO, HOMBRO), () => k.quad('liso', [-0.4, 0.12, 0.012], [0.4, 0.12, 0.012], [0.4, 1.28, 0.012], [-0.4, 1.28, 0.012], HUECO))
  })
  k.quad('liso', [-0.2, PUNTA, 0.2], [0.2, PUNTA, 0.2], [0.2, PUNTA, -0.2], [-0.2, PUNTA, -0.2], CAL)
  k.tubo('liso', V(0, PUNTA, 0), V(0, PUNTA + 1.5, 0), 0.035, HIERRO, 5, 0.012)
}

/** Render scored as ashlar: every third joint is deep, the rest are hairlines. */
function* fuste(k: Kit): Generator<void> {
  const rng = seeded(1936)
  const tonos = Array.from({ length: 7 }, (_, i) => pintura(new THREE.Color(TONO).multiplyScalar(0.955 + i * 0.0075), 0.95))
  for (let q = 0; q < 4; q++) {
    k.en(0, 0, 0, (q * Math.PI) / 2, () => {
      for (let i = 0; i < HILADAS; i += 3) franja(k, hilada(i), hilada(i + 3), -0.012)
      for (let i = 0; i < HILADAS; i++) {
        const [y0, y1] = [hilada(i), hilada(i + 1)]
        const [a, b] = [medio(y0), medio(y1)]
        const cortes = [-Infinity, ...Array.from({ length: 7 }, (_, j) => (j - 3 + (i % 2) / 2) * 1.75).filter((x) => Math.abs(x) < b - 0.25), Infinity]
        const z = cara(0)
        for (let j = 0; j < cortes.length - 1; j++) {
          const [l, r] = [cortes[j], cortes[j + 1]]
          k.quad('liso', z(Math.max(l, -a), y0), z(Math.min(r, a), y0), z(Math.min(r, b), y1), z(Math.max(l, -b), y1), tonos[Math.floor(rng() * tonos.length)])
          if (j) k.quad('liso', cara(0.006)(l - 0.008, y0), cara(0.006)(l + 0.008, y0), cara(0.006)(l + 0.008, y1), cara(0.006)(l - 0.008, y1), JUNTA)
        }
        if (i) { const g = i % 3 ? 0.008 : 0.022; franja(k, y0 - g, y0 + g, 0.007, i % 3 ? JUNTA : JUNTA_FUERTE) }
      }
      for (let i = 0; i < 30; i++) {
        const y = hilada(3 + 3 * Math.floor(rng() * 15))
        const [x, w, h] = [(rng() * 2 - 1) * (medio(y) - 0.15), 0.02 + rng() * 0.05, 0.5 + rng() * 2]
        const z = cara(0.004)
        k.quad('liso', z(x - w * 0.2, y - h), z(x + w * 0.2, y - h), z(x + w, y), z(x - w, y), DERRAME)
      }
    })
    yield
  }
  punta(k)
  cuatro(k, () => {
    franja(k, ALTO - 0.025, ALTO + 0.02, 0.012, JUNTA_FUERTE)
    k.con(new THREE.Matrix4().makeRotationX(-INCLINA).setPosition(0, ALTO, HOMBRO), () => {
      for (const s of [-1, 1]) k.caja('liso', s * 0.43, 0.7, 0.02, 0.06, 1.24, 0.07, CAL)
      k.caja('liso', 0, 1.31, 0.02, 0.92, 0.06, 0.09, CAL).caja('liso', 0, 0.5, 0.02, 0.8, 0.03, 0.03, HIERRO, 'ZYy')
      for (const [y, w] of [[1.7, 1.12], [2.9, 0.68], [3.8, 0.34]]) k.quad('liso', [-w, y, 0.006], [w, y, 0.006], [w, y + 0.02, 0.006], [-w, y + 0.02, 0.006], JUNTA)
    })
  })
  yield
}

/** Faces in turning order from the south: south, east, north, west. */
const TEXTOS: readonly (readonly [string, number, number])[][] = [
  [['SEGUNDA FUNDACION', 9.5, 0.3], ['POR', 9, 0.24], ['JUAN DE GARAY', 8.2, 0.42], ['XI DE JUNIO DE', 7.5, 0.26], ['MDLXXX', 6.9, 0.3]],
  [['BUENOS AIRES', 10.3, 0.24], ['A LA REPUBLICA', 9.75, 0.34], ['EN EL IV CENTENARIO DE LA FUNDACION', 8.5, 0.27], ['DE LA CIUDAD POR', 8.13, 0.26], ['DON PEDRO DE MENDOZA', 7.15, 0.42], ['II DE FEBRERO DE', 6.62, 0.28], ['MDXXXVI', 5.7, 0.32]],
  [['EN ESTE SITIO', 10.2, 0.36], ['EN LA TORRE DE SAN NICOLAS', 9.45, 0.25], ['FUE IZADA POR PRIMERA VEZ', 8.95, 0.25], ['EN LA CIUDAD', 8.45, 0.25], ['LA BANDERA NACIONAL', 7.45, 0.36], ['EL XXIII DE AGOSTO DE', 6.9, 0.25], ['MDCCCXII', 6.35, 0.27]],
  [['CAPITAL FEDERAL', 10.2, 0.38], ['LEY DICTADA POR EL CONGRESO NACIONAL', 9.5, 0.22], ['EL XX DE SEPTIEMBRE DE MDCCCLXXX', 9.05, 0.22], ['A INICIATIVA DEL PRESIDENTE', 8.64, 0.22], ['NICOLAS AVELLANEDA', 8.18, 0.3], ['DECRETO DEL PRESIDENTE', 7.5, 0.22], ['JULIO A. ROCA', 6.9, 0.34], ['VI DE DICIEMBRE DE', 6.4, 0.22], ['MDCCCLXXX', 5.95, 0.22]],
]
function pie(k: Kit) {
  k.caja('tiles', 0, SUELO + 0.05, 0, 12, 0.14, 12, GRANITO, 'XxZzY')
  cuatro(k, (q) => {
    for (const [t, y, h] of TEXTOS[q]) inscripcion(k, t, y, h, 4.7, GRABADO, cara(0.012))
    franja(k, SUELO, 0.5, 0.02, DERRAME)
  })
  k.en(0, 0, 0, -Math.PI / 2, () => {
    const z = medio(1.3)
    k.caja('liso', 0, 1.35, z, 1, 2.2, 0.1, HIERRO, 'Z').caja('liso', 0.32, 1.3, z + 0.07, 0.05, 0.2, 0.05, REJA)
    for (const x of [-0.56, 0.56]) k.caja('liso', x, 1.35, z + 0.02, 0.1, 2.3, 0.14, JUNTA_FUERTE)
    k.caja('liso', 0, 2.5, z, 1.22, 0.1, 0.16, JUNTA_FUERTE)
    for (const y of [0.75, 1.35, 1.95]) k.caja('liso', 0, y, z + 0.052, 0.8, 0.03, 0.02, JUNTA_FUERTE, 'ZYy')
  })
}

function verja(k: Kit, r: number) {
  for (const y of [0.45, 1.95]) k.caja('liso', 0, y, r, r * 2, 0.05, 0.05, REJA)
  const n = Math.round((r * 2) / 0.15)
  for (let i = 0; i < n; i++) {
    const x = -r + (r * 2 * i) / n
    k.caja('liso', x, 1.26, r, 0.026, 1.96, 0.026, REJA, 'XxZz').tubo('liso', V(x, 2.24, r), V(x, 2.36, r), 0.02, REJA, 4, 0.001)
  }
  for (let i = 0; i < 4; i++) k.caja('liso', -r + (r * i) / 2, 1.3, r, 0.1, 2.2, 0.1, REJA)
}

function letras(): [THREE.Shape, THREE.Shape] {
  const pts = (l: P2[]) => l.map(([x, y]) => new THREE.Vector2(x, y))
  const ojo = (x: number, y: number, rx: number, ry: number) => { const h = new THREE.Path(); h.absellipse(x, y, rx, ry, 0, Math.PI * 2, true); return h }
  const B = new THREE.Shape()
  B.moveTo(-3.1, 0).lineTo(1.5, 0).absarc(1.45, 1.65, 1.65, -Math.PI / 2, 0.95, false).absarc(1.3, 4.4, 1.55, -0.75, Math.PI / 2, false).lineTo(-2.7, 5.95).quadraticCurveTo(-3.1, 5.95, -3.1, 5.5).closePath()
  B.holes.push(ojo(0.1, 1.75, 1, 0.5), ojo(0, 4.25, 0.9, 0.42))
  const A = new THREE.Shape(pts([[-3.4, 0], [-1.25, 0], [-0.85, 1.25], [0.85, 1.25], [1.25, 0], [3.4, 0]]))
  A.lineTo(1.65, 5.3).quadraticCurveTo(1.4, 5.95, 0.8, 5.95).lineTo(-0.8, 5.95).quadraticCurveTo(-1.4, 5.95, -1.65, 5.3).closePath()
  A.holes.push(new THREE.Path(pts([[-0.6, 2.35], [0, 4], [0.6, 2.35]])))
  return [B, A]
}
const LETRAS = [-4.3, 4.3]
const HOJAS = ['#2c3b1c', '#3a4f22', '#435b27', '#4e692d', '#5a7633', '#6c873d'].map((q) => pintura(q, 0.8))
const PASTIZAL = ['#6d5a4a', '#7c6650', '#5c4a44', '#77703f'].map((q) => pintura(q, 0.9))
const ESPIGA = pintura('#b79f86', 1)

/** Lit post bent like a sail, as in the plaza since its last works. */
function vela(k: Kit, x: number, z: number, giro: number, n = 8) {
  k.en(x, SUELO, z, giro, () => {
    k.caja('liso', 0, 0.12, 0, 1.3, 0.24, 1.3, GRANITO, 'XxZzY')
    const at = (i: number) => { const t = i / n; return V(0, 0.2 + 6.8 * Math.sin(t * 1.15) / Math.sin(1.15), 1.9 * (1 - Math.cos(t * 1.15)) / (1 - Math.cos(1.15))) }
    const w = (i: number) => 0.13 + 0.3 * Math.sin((0.12 + 0.8 * (i / n)) * Math.PI)
    const en = (i: number, s: number, e: number): P3 => { const [q, t] = [at(i), (i / n) * 1.15]; return [s * w(i), q.y - e * Math.sin(t) * 0.8, q.z + e * Math.cos(t * 0.8)] }
    for (let i = 0; i < n; i++) {
      const j = i + 1
      k.quad('liso', en(i, -1, 0.09), en(i, 1, 0.09), en(j, 1, 0.09), en(j, -1, 0.09), i > n / 6 ? LAMPARA : REJA).quad('liso', en(i, 1, -0.09), en(i, -1, -0.09), en(j, -1, -0.09), en(j, 1, -0.09), REJA)
      for (const s of [-1, 1]) k.quad('liso', en(i, s, 0.09 * s), en(i, s, -0.09 * s), en(j, s, -0.09 * s), en(j, s, 0.09 * s), REJA)
    }
  })
}

export function obelisco(city: City): Hito {
  const isla = manzanaEn(city, -58.3816, -34.6037)
  const [norte, sur] = [manzanaEn(city, -58.3816, -34.6033), manzanaEn(city, -58.3816, -34.6042)]
  const local = (b: typeof isla): P2[] => contorno(b).map(([x, z]) => [x - isla.cx, z - isla.cz])
  const pi = local(isla)
  /** The two halves of the plaza: outline, side of the obelisk, center and depth of its paved half circle. */
  const medias = [{ p: local(norte), s: -1, cx: -3.5, z: -20, rx: 27, rz: 25 }, { p: local(sur), s: 1, cx: -1, z: 22, rx: 25.5, rz: 25 }]
  type Media = (typeof medias)[number]
  const arco = (m: Media, d: number, g: number): P2 => [m.cx + Math.cos(g) * (m.rx + d), m.z + m.s * Math.sin(g) * (m.rz + d)]
  const patio = (m: Media, d: number, n: number) => Array.from({ length: n + 1 }, (_, i) => arco(m, d, (i / n) * Math.PI))
  const fondoLetras = -62
  const banderas: Bandera[] = [
    { x: -3.5, y: 15.4, z: -48.4, giro: 0.5, ancho: 6.4, alto: 4.1, tipo: 'argentina' },
    { x: 7, y: 15.4, z: 49.6, giro: 0.5, ancho: 6.4, alto: 4.1, tipo: 'argentina' },
    { x: -9, y: 13.2, z: 49.4, giro: 0.4, ancho: 5, alto: 3.3, tipo: 'ciudad' },
  ]
  const mastiles = (k: Kit, seg: number) => { for (const f of banderas) mastil(k, f.x, f.z, f.y + f.alto + 0.15, CAL, seg) }
  const suelo = (k: Kit, fino: boolean) => {
    const [duro, pasto] = fino ? (['tiles', 'grass'] as const) : (['liso', 'liso'] as const)
    const cesped = fino ? PASTO : pintura('#4d5c2b', 1)
    k.piso(duro, pi, 0.18, PISO)
    for (const m of medias) {
      k.piso(fino ? 'concrete' : 'liso', m.p, 0.18, PISO_CLARO)
      k.piso(pasto, mitad(encoger(m.p, 1.1), m.z + m.s * 9, m.s), 0.21, cesped)
      k.piso(duro, patio(m, 0, fino ? 48 : 18), 0.24, PISO)
    }
  }
  const velas = medias.flatMap((m) => [0.32, Math.PI - 0.32].map((g) => ({ p: arco(m, -4, g), giro: g < 1 ? -Math.PI / 2 : Math.PI / 2 })))
  const enLetras = (k: Kit, f: (i: number) => void) => LETRAS.forEach((x, i) => k.en(-3.5 - x, 0, fondoLetras, Math.PI, () => f(i)))
  return {
    id: 'obelisco', x: isla.cx, z: isla.cz, giro: 0, radio: 60, manzanas: [isla, norte, sur],
    luces: [[-9, -9], [9, -9], [-9, 9], [9, 9]].map(([x, z]) => ({ x: isla.cx + x, z: isla.cz + z, radius: 16, color: '#ffe3b0', power: 1.4 })),
    lejos(k) {
      suelo(k, false)
      const desde = k.marca()
      cuatro(k, () => {
        for (let i = 0; i < HILADAS; i += 6) franja(k, hilada(i), hilada(i + 6), 0, CAL_LEJOS)
        for (let i = 3; i <= HILADAS; i += 3) franja(k, hilada(i) - 0.022, hilada(i) + 0.022, 0.02, JUNTA_FUERTE)
      })
      punta(k)
      k.bano(desde, LUZ, luzFuste)
      const formas = letras()
      const verde = k.marca()
      enLetras(k, (i) => { const g = new THREE.ExtrudeGeometry(formas[i], { depth: 1.9, bevelEnabled: false, curveSegments: 3 }).translate(0, 0.75, -0.95); k.geo('liso', g, HOJAS[2]); g.dispose() })
      k.bano(verde, LUZ, (x, y) => luzLetras(x, y) * 0.6)
      mastiles(k, 5)
      for (const f of banderas) banderaQuieta(k, f)
      for (const v of velas) vela(k, v.p[0], v.p[1], v.giro, 4)
    },
    *cerca(k) {
      const rng = seeded(1536)
      suelo(k, true)
      yield
      const desde = k.marca()
      yield* fuste(k)
      pie(k)
      yield
      yield* k.banoPartes(desde, LUZ, luzFuste)
      for (let q = 0; q < 4; q++) { k.en(0, 0, 0, (q * Math.PI) / 2, () => verja(k, 5.5)); yield }
      for (const s of [-1, 1]) for (const z of [-3, 0, 3]) k.en(s * 13, SUELO, z, -s * Math.PI / 2, () => k.caja('liso', 0, 0.3, 0, 0.8, 0.5, 0.4, HIERRO).caja('liso', 0, 0.34, 0.2, 0.7, 0.38, 0.03, FOCO, 'Z'))
      for (const m of medias) {
        // Low granite wall round the arc, open at both ends
        const [n, g0] = [44, 0.42]
        for (let i = 0; i < n; i++) {
          const g = (j: number) => g0 + ((Math.PI - 2 * g0) * j) / n
          const [[ax, az], [bx, bz]] = [arco(m, 0.3, g(i)), arco(m, 0.3, g(i + 1))]
          k.barra('concrete', V(ax, 0.42, az), V(bx, 0.42, bz), 0.6, GRANITO, 0.5)
        }
        yield
        for (let i = 1; i < 9; i++) {
          const z = i * 2.75
          const x = m.rx * Math.sqrt(Math.max(0, 1 - (z / m.rz) ** 2)) - 0.3
          k.caja('tiles', m.cx, 0.25, m.z + m.s * z, x * 2, 0.02, 0.35, PISO_CLARO, 'Y')
        }
        // Shields of the provinces on the slope
        for (let i = 0; i < 23; i++) {
          const g = Math.PI / 2 + (i - 11) * 0.066
          if (Math.abs(i - 11) < 1 && m.s < 0) continue
          const [x, z] = arco(m, 2.1, g)
          k.con(k.giro(x, 0.42, z, Math.atan2(m.cx - x, m.z - z), -1.05), () => {
            k.caja('concrete', 0, 0, -0.05, 1.25, 1.5, 0.12, GRANITO, 'XxZYy')
            const o = new THREE.Shape(); o.moveTo(0, -0.62).quadraticCurveTo(0.5, -0.35, 0.46, 0.5).lineTo(-0.46, 0.5).quadraticCurveTo(-0.5, -0.35, 0, -0.62)
            k.recorte('liso', o, 0.05, 0, 0, 0, PLACA, 5).caja('liso', 0, 0.02, 0.055, 0.5, 0.42, 0.02, PISO, 'XxZYy')
          })
        }
        yield
        for (let i = 0; i < 14; i++) k.torno('concrete', [[0.13, 0], [0.13, 0.7], [0.09, 0.8], [0.001, 0.82]], m.cx - 22 + i * 3.4, SUELO, m.z + m.s * 0.9, PISO_CLARO, 10)
        yield
      }
      mastiles(k, 12)
      for (const v of velas) vela(k, v.p[0], v.p[1], v.giro)
      yield
      const formas = letras()
      k.caja('liso', -3.5, 0.22, fondoLetras, 17, 0.14, 4.6, TIERRA, 'XxZzY')
      enLetras(k, () => { for (const y of [0.45, 1.2]) k.caja('liso', 0, y - 0.05, 0, 6.2, 0.06, 1.2, HIERRO); for (const x of [-2.6, -1.7, 1.7, 2.6]) k.caja('liso', x, 0.5, 0, 0.09, 0.9, 1.1, HIERRO) })
      const desdeLetras = k.marca()
      for (const [i, x] of LETRAS.entries()) yield* k.enPartes(-3.5 - x, 0, fondoLetras, Math.PI, cerco(k, [formas[i]], 1.9, 0.75, HOJAS, rng))
      yield* k.banoPartes(desdeLetras, LUZ, luzLetras)
      for (let i = 0; i < 6; i++) k.en(-12 + i * 3.4, 0.25, fondoLetras - 3.2, 0, () => k.caja('liso', 0, 0.12, 0, 0.4, 0.24, 0.3, HIERRO).caja('liso', 0, 0.25, 0.05, 0.32, 0.02, 0.2, FOCO, 'Y'))
      yield
      // Beds of purple grass beside the letters and along the slope
      const macizo = function* (n: number, x: number, z: number, rx: number, rz: number): Generator<void> {
        k.piso('liso', Array.from({ length: 20 }, (_, i): P2 => [x + Math.cos((i / 20) * Math.PI * 2) * rx, z + Math.sin((i / 20) * Math.PI * 2) * rz]), 0.225, TIERRA)
        for (let i = 0; i < n; i++) {
          const [g, r] = [rng() * Math.PI * 2, Math.sqrt(rng()) * 0.96]
          mata(k, x + Math.cos(g) * r * rx, z + Math.sin(g) * r * rz, 0.75 + rng() * 0.45, PASTIZAL[Math.floor(rng() * 4)], rng() < 0.55 ? ESPIGA : null, rng)
          if (i % 12 === 11) yield
        }
      }
      yield* macizo(105, 12.5, -64, 6.5, 4)
      yield* macizo(105, -19.5, -64, 6.5, 4)
      yield* macizo(90, -3.5, -71.5, 8, 2)
      yield* macizo(110, -1, 64, 12, 3)
    },
    vivo(g) {
      const mover = banderasVivas(g, banderas)
      return (f) => mover(f.t)
    },
  }
}
