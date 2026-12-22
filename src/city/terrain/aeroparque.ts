import * as THREE from 'three'
import type { Frame } from '../../core/types'
import { type City, toMeters } from '../city'
import { Kit, type P2, type Pintura, V, pintura } from '../hitos/kit'
import { material } from '../hitos/materiales'
import { HORMIGON } from '../hitos/paleta'
import { avion, vuelo } from './aviones'
import { materialCampo } from './campo'
import { aeroparque, contorno } from './lugares'

const PASTO = pintura('#66753f', 1)
const PISTA = pintura('#4a4b4d', 1)
const RODAJE = pintura('#6a6966', 1)
const PLATAFORMA = pintura('#a7a59e', 1)
const BLANCO = pintura('#f1f0ea', 0.8)
const AMARILLO = pintura('#d9a520', 0.8)
const VIDRIO = pintura('#27353c', 0.08, 0.2, '#ffe2b4', 0.9)
const PANEL = pintura('#dfe3e4', 0.5, 0.1)
const TECHO = pintura('#c9ccca', 0.55, 0.2)
const LUZ_PISTA = pintura('#fff6da', 0.4, 0, '#ffe9b8', 14)
const LUZ_AZUL = pintura('#3a66ff', 0.4, 0, '#2f5cff', 12)
const LUZ_VERDE = pintura('#3cff8a', 0.4, 0, '#28ff78', 12)

/** Real runway 13/31: heading 131°. In local, +z is direction 13 and -x the Avenida Lugones side. */
const CENTRO = toMeters(-58.4156, -34.5592)
const GIRO = (51 * Math.PI) / 180
const [Z0, Z1, PX] = [-1125, 1395, -30]
const TX = 95
const PUESTOS = [170, 260, 350, 440, 560, 650, 740, 830, 930]

const cinta = (k: Kit, x: number, z0: number, z1: number, w: number, y: number, p: Pintura) => k.tramo('liso', x - w / 2, x + w / 2, y - 0.02, y, z0, z1, p, 'Y')
const enLocal = (k: Kit, f: () => void) => k.en(CENTRO.x, 0, CENTRO.z, GIRO, f)

const DIGITOS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  1: [[0, 0, 0.8, 9]], 3: [[0, 4.1, 3, 0.8], [0, 0, 3, 0.8], [0, -4.1, 3, 0.8], [1.3, 0, 0.8, 9]],
}
function numero(k: Kit, n: string, z: number, lado: 1 | -1) {
  k.en(PX, 0, z, lado > 0 ? Math.PI : 0, () => [...n].forEach((d, i) => { for (const [x, y, w, h] of DIGITOS[d]) k.tramo('liso', (i - 0.5) * 6 + x - w / 2, (i - 0.5) * 6 + x + w / 2, 0.24, 0.25, -y - h / 2, -y + h / 2, BLANCO, 'Y') }))
}

function pavimento(k: Kit) {
  cinta(k, PX, Z0, Z1, 45, 0.2, PISTA)
  cinta(k, TX, -760, Z1, 23, 0.2, RODAJE)
  for (const z of [-740, -330, 120, 620, 1090, 1380]) k.tramo('liso', PX, TX, 0.18, 0.2, z - 11, z + 11, RODAJE, 'Y')
  k.tramo('liso', TX + 8, 232, 0.19, 0.21, 90, 1010, PLATAFORMA, 'Y').tramo('liso', -232, -150, 0.19, 0.21, -640, -80, PLATAFORMA, 'Y')
  k.tramo('liso', -152, PX, 0.18, 0.2, -350, -328, RODAJE, 'Y')
}

function marcas(k: Kit) {
  for (let z = Z0 + 130; z < Z1 - 130; z += 50) cinta(k, PX, z, z + 30, 0.9, 0.25, BLANCO)
  for (const s of [-1, 1]) cinta(k, PX + s * 21.6, Z0, Z1, 0.9, 0.25, BLANCO)
  for (const [z, s] of [[Z0, 1], [Z1, -1]] as const) {
    for (let i = 0; i < 12; i++) { const x = PX + (i < 6 ? -20 + i * 3.4 : 3 + (i - 6) * 3.4); k.tramo('liso', x - 0.9, x + 0.9, 0.24, 0.25, ...([z + s * 8, z + s * 38].sort((a, b) => a - b) as [number, number]), BLANCO, 'Y') }
    for (const q of [-1, 1]) for (const [d, w] of [[300, 6], [150, 1.8], [450, 1.8]]) k.tramo('liso', PX + q * 9 - w / 2, PX + q * 9 + w / 2, 0.24, 0.25, z + s * d - 24, z + s * d + 24, BLANCO, 'Y')
  }
  numero(k, '13', Z0 + 62, 1)
  numero(k, '31', Z1 - 62, -1)
  cinta(k, TX, -750, Z1 - 5, 0.35, 0.25, AMARILLO)
  for (const z of PUESTOS) k.tramo('liso', TX, 206, 0.24, 0.25, z - 0.18, z + 0.18, AMARILLO, 'Y')
}

function luces(k: Kit) {
  for (let z = Z0; z <= Z1; z += 60) for (const s of [-1, 1]) k.caja('liso', PX + s * 24, 0.4, z, 0.5, 0.4, 0.5, LUZ_PISTA)
  for (let z = -740; z <= Z1; z += 60) for (const s of [-1, 1]) k.caja('liso', TX + s * 13, 0.35, z, 0.4, 0.3, 0.4, LUZ_AZUL)
  for (const z of [Z0 - 2, Z1 + 2]) for (let i = -5; i <= 5; i++) k.caja('liso', PX + i * 4.2, 0.4, z, 0.6, 0.4, 0.6, LUZ_VERDE)
}

function terminal(k: Kit) {
  k.tramo('liso', 232, 274, 0.1, 12, 200, 880, VIDRIO, 'XxZz').tramo('liso', 231.6, 274.4, 5.6, 6.6, 199.6, 880.4, PANEL, 'XxZz').tramo('liso', 231.6, 274.4, 0.1, 1.3, 199.6, 880.4, PANEL, 'XxZz')
  // Wavy roof
  const n = 68
  const y = (i: number) => 12.4 + 1.7 * Math.abs(Math.sin((i / n) * Math.PI * 8.5))
  const z = (i: number) => 192 + (696 * i) / n
  for (let i = 0; i < n; i++) k.quad('liso', [224, y(i), z(i)], [224, y(i + 1), z(i + 1)], [282, y(i + 1), z(i + 1)], [282, y(i), z(i)], TECHO).quad('liso', [224, 11.9, z(i)], [224, 11.9, z(i + 1)], [224, y(i + 1), z(i + 1)], [224, y(i), z(i)], PANEL).quad('liso', [282, 11.9, z(i + 1)], [282, 11.9, z(i)], [282, y(i), z(i)], [282, y(i + 1), z(i + 1)], PANEL)
  for (let i = 0; i <= 85; i++) k.caja('liso', 231.7, 6, 200 + i * 8, 0.35, 12, 0.35, PANEL, 'xZzY')
  for (const p of PUESTOS.slice(0, 8)) {
    k.tramo('liso', 202, 232, 4.2, 7, p + 9, p + 12, PANEL).tramo('liso', 202.2, 231, 5, 6.3, p + 8.95, p + 12.05, VIDRIO, 'Zz').tramo('liso', 198, 203, 4, 7.2, p + 8, p + 13, PANEL)
    k.caja('liso', 206, 2, p + 10.5, 0.7, 4.2, 2.2, HORMIGON)
  }
}

function torre(k: Kit) {
  const [x, z] = [256, 942]
  k.tramo('liso', x - 14, x + 14, 0.1, 6, z - 12, z + 12, PANEL).tubo('concrete', V(x, 0, z), V(x, 34, z), 3.1, HORMIGON, 20, 2.7)
  k.torno('liso', [[2.8, 33], [5.6, 36], [5.6, 36.6]], x, 0, z, HORMIGON, 12).torno('liso', [[5.2, 36.6], [6, 40.2]], x, 0, z, VIDRIO, 12).torno('liso', [[6.4, 40.2], [6.4, 40.9], [0.1, 41.4]], x, 0, z, PANEL, 12)
  k.barra('liso', V(x, 41, z), V(x, 48, z), 0.18, PANEL).caja('liso', x, 48.1, z, 0.5, 0.5, 0.5, pintura('#ff3020', 0.5, 0, '#ff2010', 15))
}

function hangares(k: Kit) {
  for (let i = 0; i < 6; i++) {
    const z = -590 + i * 92
    const arco = Array.from({ length: 13 }, (_, j): P2 => [Math.cos((j / 12) * Math.PI) * 32, 0.2 + Math.sin((j / 12) * Math.PI) * 17])
    for (let j = 0; j < 12; j++) {
      const [[a, ya], [b, yb]] = [arco[j], arco[j + 1]]
      k.quad('chapa', [-232, ya, z + a], [-185, ya, z + a], [-185, yb, z + b], [-232, yb, z + b], TECHO)
      k.quad('liso', [-185, 0.1, z + a], [-185, 0.1, z + b], [-185, yb, z + b], [-185, ya, z + a], j > 2 && j < 9 ? pintura('#4b545a', 0.6, 0.3) : PANEL)
    }
  }
}

/** Complete Aeroparque. The flying plane repeats takeoff and landing, and is visible from the whole coast. */
export function crearAeroparque(city: City): { objetos: THREE.Object3D[]; detalle: THREE.Mesh[]; update(f: Frame): void } {
  const [piso, pista, k] = [new Kit(), new Kit(), new Kit()]
  piso.piso('liso', contorno(aeroparque(city)), 0.17, PASTO)
  enLocal(pista, () => pavimento(pista))
  enLocal(k, () => { marcas(k); luces(k); terminal(k); torre(k); hangares(k) })
  const suelos = [piso, pista].map((q) => { const o = new THREE.Mesh(q.geometria('liso'), materialCampo()); o.receiveShadow = true; return o })

  const base = new THREE.Matrix4().makeRotationY(GIRO).setPosition(CENTRO.x, 0, CENTRO.z)
  const lugar = (x: number, y: number, z: number, giro: number, cabeceo = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-cabeceo, giro, 0, 'YXZ')).setPosition(x, y, z).premultiply(base)
  const quietos = [...PUESTOS.filter((_, i) => i !== 4).map((z) => lugar(184, 0.21, z, Math.PI / 2)), lugar(TX, 0.21, -120, Math.PI), lugar(-170, 0.21, -245, 2.2)]
  const g = avion()
  const parque = new THREE.InstancedMesh(g, material('liso'), quietos.length)
  quietos.forEach((m, i) => parque.setMatrixAt(i, m))
  parque.castShadow = parque.receiveShadow = true
  const volando = new THREE.Mesh(g, material('liso'))
  volando.castShadow = true
  volando.frustumCulled = false
  const detalle = [...k.claves.map((c) => k.objeto(c)), parque]
  return {
    objetos: [...suelos, ...detalle, volando],
    detalle,
    update(f) {
      const v = vuelo(f.t, Z1 - Z0)
      volando.visible = v !== null
      if (v) volando.matrixWorld.copy(volando.matrix.copy(lugar(PX, 0.21 + v.y, Z0 + v.s, 0, v.cabeceo)))
    },
  }
}
