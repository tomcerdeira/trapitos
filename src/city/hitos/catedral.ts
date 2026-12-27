import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { TEJA, tejado } from './cabildo'
import { anillo, bulto, dentillos, estatua, hiladas, vano } from './clasico'
import { corintia } from './congreso'
import { cornisa, cupula, lados } from './fachada'
import { type Kit, type P2, V, deUna, pintura } from './kit'
import { reja } from './mayo'
import { HIERRO, MADERA, VIDRIO, vidrio } from './paleta'
import type { Hito } from './sitios'
import { vecinos, vecinosLejos } from './vecinos'

// The Metropolitan Cathedral: twelve columns in front, a carved pediment, tile roofs in a cross and the dome. Sizes from OpenStreetMap.
const PIEDRA = pintura('#b8ab93', 1)
const CLARA = pintura('#c8bda7', 0.9)
const FONDO = pintura('#9c907b', 1)
const OSCURA = pintura('#857a68', 1)
const FRISO = pintura('#ab9f88', 1)
const AZULEJO = pintura('#c4c8ca', 0.45)
const NERVIO = pintura('#e2e2dd', 0.7)
const VEREDA = pintura('#bdb6a8', 1)

const R = 22.8
/** Floor, top of the columns, top of the entablature, top of the pediment. */
const [PISO, CAPITEL, CORNISA, CIMA] = [0.75, 13.9, 17.6, 24.6]
const COLS = 12
const PASO = (R - 1.5) * 2 / (COLS - 1)
/** Lines behind the front: columns, church wall, end of the wide front body, transept and back wall. */
const [ZC, ZM, ZF, ZT0, ZT1, ZB] = [-2.4, -9, -22, -49.5, -66, -92]
const NAVE = 8.2
const [CZ, RD] = [-58, 6.6]
const colX = (i: number) => -(R - 1.5) + PASO * i

function* portico(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  for (let i = 0; i < 4; i++) k.tramo('liso', -R - 0.2, R + 0.2, 0, PISO - i * 0.17, ZM, -1.2 + i * 0.36, CLARA, 'XxZY')
  const columna = (x: number, z: number) => {
    k.caja('liso', x, PISO + 0.2, z, 2.3, 0.4, 2.3, PIEDRA, 'XxZzY')
    if (fino) corintia(k, x, PISO + 0.4, z, 0.92, CAPITEL - PISO - 0.4, 16)
    else k.torno('liso', [[1.05, 0], [0.92, 0.6], [0.8, 11.4], [1.25, 12.75]], x, PISO + 0.4, z, CLARA, 8)
  }
  for (let i = 0; i < COLS; i++) { columna(colX(i), ZC); if (fino && i % 3 === 2) yield }
  // Church wall, with the short side walls that close the porch.
  k.tramo('liso', -R + 0.5, R - 0.5, 0, CAPITEL, ZF, ZM, PIEDRA, 'XxZz')
  for (const s of [-1, 1]) k.tramo('liso', s * (R - 1.5) - 1, s * (R - 1.5) + 1, PISO, CAPITEL, ZM, ZM + 1.9, CLARA, 'XxZ')
  if (fino) hiladas(k, -R + 2.6, R - 2.6, PISO + 0.6, CAPITEL - 0.8, ZM, OSCURA, 0.95)
  const eje = (bahia: number) => colX(bahia) + PASO / 2
  for (const b of [2, 5, 8]) {
    const w = b === 5 ? 2.7 : 2.3
    if (fino) {
      vano(k, eje(b), PISO, ZM, w, 5.6, { hoja: MADERA, piedra: CLARA, puerta: true, vidrio: MADERA, corona: 'recta', marco: 0.4 })
      for (const q of [-1, 1]) k.tramo('liso', eje(b) + q * (w / 2 + 0.45) - 0.18, eje(b) + q * (w / 2 + 0.45) + 0.18, PISO + 5.4, PISO + 6.2, ZM, ZM + 0.6, CLARA)
    } else k.caja('liso', eje(b), PISO + 2.8, ZM + 0.05, w, 5.6, 0.06, MADERA, 'Z')
  }
  for (const b of [1, 4, 6, 9]) {
    const y = PISO + 5
    anillo(k, eje(b), y, ZM, 0.001, 1.15, 0.05, FONDO, fino ? 24 : 10, 0, Math.PI * 2)
    if (!fino) continue
    anillo(k, eje(b), y, ZM, 1.1, 1.35, 0.14, OSCURA, 24, 0, Math.PI * 2)
    for (const a of [0.7, -0.7]) k.barra('liso', V(eje(b) - Math.sin(a) * 0.75, y - Math.cos(a) * 0.75, ZM + 0.1), V(eje(b) + Math.sin(a) * 0.75, y + Math.cos(a) * 0.75, ZM + 0.1), 0.16, CLARA, 0.08)
  }
  yield
  // Entablature.
  k.tramo('liso', -R, R, CAPITEL, CORNISA - 0.6, ZF, ZC + 1.1, PIEDRA)
  if (fino) {
    k.tramo('liso', -R - 0.1, R + 0.1, CAPITEL + 1, CAPITEL + 1.15, ZF, ZC + 1.2, CLARA)
    k.tramo('liso', -R - 0.02, R + 0.02, CAPITEL + 1.2, CORNISA - 1, ZF, ZC + 1.12, FRISO, 'XxZ')
    // Garlands of the frieze.
    const n = 24
    for (let i = 0; i < n; i++) {
      const at = (t: number) => { const u = t / 4; return V(-R + (R * 2 * (i + u)) / n, CAPITEL + 2.45 - Math.sin(u * Math.PI) * 0.75, ZC + 1.18) }
      for (let t = 0; t < 4; t++) k.barra('liso', at(t), at(t + 1), 0.22 + (t % 3 ? 0.1 : 0), CLARA, 0.16)
      bulto(k, at(0).x, CAPITEL + 2.4, ZC + 1.2, 0.2, 0.26, 0.14, CLARA)
      if (i % 6 === 5) yield
    }
    dentillos(k, -R, R, CORNISA - 0.75, ZC + 1.1, CLARA, 0.62, 0.3)
  }
  cornisa(k, -R, R, CORNISA - 0.6, ZC + 1.1, 1.1, 0.6, CLARA)
  for (const s of [-1, 1]) k.en(s * R, 0, (ZF + ZC + 1.1) / 2, (s * Math.PI) / 2, () => { const h = (ZC + 1.1 - ZF) / 2; cornisa(k, -h, h, CORNISA - 0.6, 0, 1.1, 0.6, CLARA) })
  yield
  // Pediment and the front roof.
  const [w, z] = [R + 1.1, ZC + 1.1]
  k.quad('liso', [-w, CORNISA, z], [w, CORNISA, z], [0, CIMA, z], [0, CIMA, z], FONDO)
  for (const s of [-1, 1]) {
    k.barra('liso', V(s * w, CORNISA + 0.35, z + 0.3), V(0, CIMA + 0.25, z + 0.3), 0.75, CLARA, 1.7)
    if (fino) for (let i = 1; i < 34; i++) { const t = i / 34; k.caja('liso', s * w * (1 - t), CORNISA + (CIMA - CORNISA) * t - 0.32, z + 0.3, 0.3, 0.3, 0.6, CLARA, 'XxZy') }
  }
  k.en(0, 0, (ZF + z) / 2, Math.PI / 2, () => { const h = (z - ZF) / 2; tejado(k, -h - 0.3, h - 0.1, -w, w, CORNISA + 0.05, CIMA - CORNISA + 0.3, false, FONDO) })
  yield
  // Joseph meets his brothers: a crowd that gets lower toward the corners.
  for (let i = 0; i < 27; i++) {
    const x = (i - 13) * 1.32 + (rng() - 0.5) * 0.35
    const cabe = (CIMA - CORNISA) * (1 - Math.abs(x) / w) - 1
    const h = Math.min(4.3, cabe * (0.86 + rng() * 0.14))
    if (h < 0.7) continue
    if (fino) k.en(x, CORNISA + 0.05, z + 0.32, (rng() - 0.5) * 0.9, () => estatua(k, 0, 0, 0, h, CLARA, rng() < 0.5 ? 1 : -1))
    else bulto(k, x, CORNISA + h / 2, z + 0.1, 0.5, h / 2, 0.3, CLARA)
    if (i % 5 === 4) yield
  }
  yield
}

function* cuerpo(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  // Low chapels on both sides, then nave and transept in a cross.
  k.tramo('liso', -R + 1.5, R - 1.5, 0, 12.4, ZB, ZF, PIEDRA, 'XxZz').tramo('liso', -R + 1.5, R - 1.5, 12.35, 12.4, ZB, ZF, TEJA, 'Y')
  k.tramo('liso', -NAVE, NAVE, 12, 19, ZB, ZF, PIEDRA, 'XxZz').tramo('liso', -R + 1.5, R - 1.5, 12, 19, ZT0 - 16.5, ZT0, PIEDRA, 'XxZz')
  k.en(0, 0, (ZB + ZF) / 2, Math.PI / 2, () => { const h = (ZF - ZB) / 2; tejado(k, -h, h, -NAVE - 0.6, NAVE + 0.6, 19.14, 4.4, fino, PIEDRA) })
  yield
  tejado(k, -R + 1, R - 1, ZT1 - 0.6, ZT0 + 0.6, 19.14, 4.4, fino, PIEDRA)
  yield
  for (const s of [-1, 1]) {
    for (let z = ZF - 5; z > ZB + 3; z -= 5.4) {
      const enCrucero = z < ZT0 + 1.5 && z > ZT1 - 1.5
      if (enCrucero) continue
      k.en(s * NAVE, 0, z, (s * Math.PI) / 2, () => { if (fino) vano(k, 0, 14.4, 0, 1.6, 3, { arco: true, hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.5), marco: 0.2 }); else k.caja('liso', 0, 15.8, 0.03, 1.6, 2.8, 0.06, VIDRIO, 'Z') })
    }
    k.en(s * (R - 1.5), 0, (ZT0 + ZT1) / 2, (s * Math.PI) / 2, () => { cornisa(k, -8.2, 8.2, 18.4, 0, 0.5, 0.6, CLARA); if (fino) vano(k, 0, 13.6, 0, 3.4, 3.8, { arco: true, hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 1) }) })
    k.en(s * (R - 1.5), 0, (ZF + ZB) / 2, (s * Math.PI) / 2, () => { const h = (ZF - ZB) / 2; cornisa(k, -h, h, 11.8, 0, 0.5, 0.6, CLARA); if (fino && s > 0) for (let x = -h + 4; x < h - 2; x += 5.6) vano(k, x, 4, 0, 1.7, 4, { arco: true, hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.4) }) })
    yield
  }
  // Dome.
  const seg = fino ? 40 : 14
  k.caja('liso', 0, 22, CZ, RD * 2 + 1.4, 5.4, RD * 2 + 1.4, PIEDRA)
  k.torno('liso', [[RD + 0.3, 24.6], [RD + 0.3, 25.6], [RD, 25.7], [RD, 32], [RD + 0.5, 32.3], [RD + 0.55, 32.9], [RD, 33.1]], 0, 0, CZ, CLARA, seg)
  for (let i = 0; i < 8; i++) k.en(0, 0, CZ, ((i + 0.5) * Math.PI) / 4, () => { if (fino) vano(k, 0, 26.6, RD - 0.03, 1.5, 4, { arco: true, hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.6), marco: 0.2 }); else k.caja('liso', 0, 28.6, RD, 1.5, 4, 0.1, VIDRIO, 'Z') })
  yield
  const y = fino ? cupula(k, 0, 33.1, CZ, RD, 6.9, AZULEJO, NERVIO, 16, 40) : (k.torno('liso', [[RD, 0], [RD * 0.9, 3], [RD * 0.6, 5.6], [0.9, 6.9]], 0, 33.1, CZ, AZULEJO, seg, true), 40)
  k.torno('liso', [[1.7, -0.3], [1.7, 0.3], [1.25, 0.4], [1.2, 3], [1.6, 3.2], [1.5, 3.5], [1, 4.4], [0.3, 5], [0.35, 5.3], [0.05, 5.7]], 0, y, CZ, CLARA, fino ? 14 : 7)
  if (fino) for (let i = 0; i < 6; i++) k.en(0, 0, CZ, (i * Math.PI) / 3, () => k.caja('liso', 0, y + 1.7, 1.24, 0.6, 1.9, 0.06, VIDRIO, 'Z'))
  k.tubo('liso', V(0, y + 5.6, CZ), V(0, y + 8, CZ), 0.07, HIERRO, 5).tubo('liso', V(-0.7, y + 7.2, CZ), V(0.7, y + 7.2, CZ), 0.07, HIERRO, 5)
  yield
}

/** The long low wing on San Martín street, with arches and round medals. */
function* ala(k: Kit, calle: readonly P2[], fino: boolean, rng: Rng): Generator<void> {
  k.prisma('liso', calle, 0, 10.4, PIEDRA, 'liso', TEJA)
  const l = lados(calle).sort((a, b) => a.x - b.x)[0]
  const partes = function* () {
    const h = l.largo / 2
    cornisa(k, -h, h, 9.6, 0, 0.7, 0.8, CLARA)
    k.tramo('liso', -h, h, 0, 1.3, 0, 0.2, OSCURA, 'XxZY')
    const n = 13
    for (let i = 0; i < n; i++) {
      const x = -h + ((i + 0.5) * l.largo) / n
      const puerta = i === 5
      if (!fino) { k.caja('liso', x, 4.2, 0.04, puerta ? 4 : 1.9, 5, 0.06, VIDRIO, 'Z'); continue }
      if (puerta) {
        k.tramo('liso', x - 3.4, x + 3.4, 0, 11.6, 0, 0.7, PIEDRA, 'XxZY'); cornisa(k, x - 3.4, x + 3.4, 10.9, 0.7, 0.6, 0.8, CLARA)
        k.en(0, 0, 0.7, 0, () => vano(k, x, 0.7, 0, 3.8, 7.2, { arco: true, hoja: HIERRO, piedra: CLARA, puerta: true }))
      } else {
        vano(k, x, 1.9, 0, 1.9, 4.6, { arco: true, hoja: HIERRO, piedra: CLARA, vidrio: vidrio(rng, 0.3) })
        if (i + 1 !== 5 && i < n - 1) { anillo(k, x + l.largo / n / 2, 7.6, 0, 0.001, 0.5, 0.06, FONDO, 16, 0, Math.PI * 2); anillo(k, x + l.largo / n / 2, 7.6, 0, 0.5, 0.66, 0.14, CLARA, 16, 0, Math.PI * 2) }
      }
      if (i % 3 === 2) yield
    }
  }
  yield* k.enPartes(l.x, 0, l.z, l.giro, partes())
}

const LUZ = '#ffbe5c'
/** Gold light inside the porch and on the carved pediment, almost none behind. */
const foco = (_x: number, y: number, z: number, ny: number) => {
  if (z < ZM - 0.5) return y > 24 ? 0.12 : 0.02
  if (y > CORNISA) return ny > 0.8 ? 0 : 0.6
  return y > CAPITEL ? 0.16 : z < ZC - 1.2 ? 0.2 + 0.7 * Math.exp(-y / 7) : 0.14
}

export function catedral(city: City): Hito {
  const m = manzanaEn(city, -58.3732, -34.6074)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const l = lados(borde).filter((q) => q.largo > 60).sort((a, b) => b.z - a.z)[0]
  const [c, s] = [Math.cos(l.giro), Math.sin(l.giro)]
  // The front starts 5 m from the corner of San Martín street.
  const corrido = l.largo / 2 - 5.2 - R
  const o = { x: l.x - c * corrido, z: l.z + s * corrido }
  const pts = borde.map(([x, z]): P2 => [c * (x - o.x) - s * (z - o.z), s * (x - o.x) + c * (z - o.z)])
  const oeste = pts.filter(([x]) => x < 0).sort((a, b) => b[1] - a[1])
  const filo = (z: number) => oeste[0][0] + ((oeste[1][0] - oeste[0][0]) * (z - oeste[0][1])) / (oeste[1][1] - oeste[0][1]) + 0.4
  const calle: P2[] = [[filo(ZB), ZB], [-R + 1.4, ZB], [-R + 1.4, ZM - 1], [filo(ZM - 1), ZM - 1]]
  const este = R + 15
  const [ne, se] = pts.filter(([x]) => x > 0).sort((a, b) => a[1] - b[1])
  // Side 4 touches the back of the church: nobody sees it.
  const resto: P2[] = [oeste[1], ne, se, [este, se[1]], [este, ZB - 3], [filo(ZB - 3) - 0.4, ZB - 3]]
  const enSitio = (k: Kit, partes: Iterator<void>) => k.enPartes(o.x, 0, o.z, l.giro, partes)
  const todo = function* (k: Kit, fino: boolean): Generator<void> {
    yield* cuerpo(k, fino, seeded(1791))
    yield* portico(k, fino, seeded(1822))
    yield* ala(k, calle, fino, seeded(1880))
  }
  // The light works in the frame of the church.
  const luz = (x: number, y: number, z: number, ny: number) => foco(c * (x - o.x) - s * (z - o.z), y, s * (x - o.x) + c * (z - o.z), ny)
  return {
    id: 'catedral', x: m.cx, z: m.cz, giro: 0, radio: 82, manzanas: [m],
    lejos(k) {
      k.en(o.x, 0, o.z, l.giro, () => vecinosLejos(k, resto, 6))
      const desde = k.marca()
      deUna(enSitio(k, todo(k, false)))
      k.bano(desde, LUZ, luz)
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.16, VEREDA)
      yield* enSitio(k, vecinos(k, resto, seeded(1862), { fondo: 13, min: 5, max: 7, ancho: 13, saltar: (i) => i === 4 }))
      const desde = k.marca()
      yield* enSitio(k, todo(k, true))
      yield* k.banoPartes(desde, LUZ, luz)
      k.en(o.x, 0, o.z, l.giro, () => {
        reja(k, [[R + 0.3, -3], [este - 0.2, -3]], 2.6, true)
        for (const [x, z, h] of [[R + 6, -9, 9], [R + 9, -20, 8], [R + 6, -34, 9], [R + 9, -50, 7]]) k.arbol(x, z, h, 'platano')
      })
      yield
    },
  }
}
