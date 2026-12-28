import type { Box } from '../../cars/types'
import type { City } from '../city'
import { cuadros } from './derecho'
import { type Kit, V, pintura } from './kit'
import { alMundo, type Hito } from './sitios'

// Bus station between Plaza Constitución and the train station. It sits in the middle of the wide street, where no car lane goes.
const O = { x: 4897, z: 1401.8, giro: -0.0255 }
const LARGO = 55
const ANDENES = [-10.6, 0, 10.6]
const PISTA = pintura('#77746c', 1)
const VEREDA = pintura('#a29c8f', 1)
const CORDON = pintura('#c9a52c', 0.8)
const TECHO = pintura('#8d9294', 0.5, 0.2)
const CANTO = pintura('#c79a1e', 0.6)
const POSTE = pintura('#4b4f51', 0.5, 0.4)
const CARTEL = pintura('#1f4f8c', 0.6)
const CLARO = pintura('#d8d5cc', 0.7)
const LUNA = pintura('#1d262b', 0.15, 0.2)
const GOMA = pintura('#17181a', 0.95)
const LINEAS = [['#a02420', '#d8d5cc'], ['#1f4a8a', '#d8d5cc'], ['#2f6b3c', '#cfc79f'], ['#c08a17', '#22252a']].map((l) => l.map((c) => pintura(c, 0.45)))
/** Parked buses: x, z, line, and where the front looks. */
const BUSES = [[-41, -5.3, 0, 1], [-27, -5.3, 0, 1], [12, -5.3, 1, 1], [38, -5.3, 2, 1], [-34, 5.3, 3, -1], [-3, 5.3, 1, -1], [11, 5.3, 1, -1], [44, 5.3, 0, -1]] as const
const TECHOS = [-36, 0, 36]

function colectivo(k: Kit, [x, z, linea, s]: (typeof BUSES)[number], fino: boolean) {
  const [bajo, alto] = LINEAS[linea]
  k.en(x, 0, z, s > 0 ? 0 : Math.PI, () => {
    k.tramo('liso', -5.7, 5.7, 0.35, 1.35, -1.25, 1.25, bajo, 'XxZz').tramo('liso', -5.65, 5.65, 1.35, 2.45, -1.2, 1.2, LUNA, 'XxZz').tramo('liso', -5.7, 5.7, 2.45, 3.05, -1.25, 1.25, alto, 'XxZzY')
    if (!fino) return
    for (let i = -5.65; i < 5.7; i += 1.88) for (const l of [-1, 1]) k.caja('liso', i, 1.9, l * 1.21, 0.14, 1.12, 0.06, alto)
    for (const e of [-3.4, 3.5]) for (const l of [-1, 1]) k.tubo('liso', V(e, 0.5, l * 0.95), V(e, 0.5, l * 1.29), 0.5, GOMA, 12, 0.5, true)
    k.tramo('liso', -2.6, 0.4, 3.05, 3.3, -0.8, 0.8, CLARO, 'XxZzY').caja('liso', 5.71, 2.72, 0, 0.06, 0.34, 1.7, GOMA, 'X')
    for (const l of [-1, 1]) k.caja('liso', 5.72, 0.8, l * 0.9, 0.06, 0.2, 0.34, CLARO, 'X')
  })
}

function terminal(k: Kit, fino: boolean) {
  const y = fino ? 0.03 : 0.1
  k.tramo('liso', -LARGO, LARGO, 0, y, -13, 13, PISTA, 'Y')
  for (const z of ANDENES) {
    k.tramo('liso', -LARGO, LARGO, 0, y + 0.03, z - 2.1, z + 2.1, CORDON, 'Y').tramo('liso', -LARGO + 0.25, LARGO - 0.25, 0, y + 0.05, z - 1.85, z + 1.85, VEREDA, 'Y')
    for (const x of TECHOS) {
      k.tramo('liso', x - 14, x + 14, 3.3, 3.42, z - 1.9, z + 1.9, TECHO).tramo('liso', x - 14.05, x + 14.05, 3.22, 3.5, z - 1.98, z - 1.9, CANTO).tramo('liso', x - 14.05, x + 14.05, 3.22, 3.5, z + 1.9, z + 1.98, CANTO)
      for (let i = -12; i <= 12; i += 6) k.barra('liso', V(x + i, 0, z), V(x + i, 3.3, z), 0.16, POSTE)
      if (fino) for (const i of [-9, 3]) {
        k.tramo('liso', x + i - 1.3, x + i + 1.3, 0.42, 0.5, z - 0.25, z + 0.25, POSTE)
        k.caja('liso', x + i + 6, 2.72, z, 1.5, 0.5, 0.08, CARTEL).caja('liso', x + i + 6, 2.72, z, 0.9, 0.12, 0.1, CLARO, 'Zz')
      }
    }
  }
  for (const b of BUSES) colectivo(k, b, fino)
}

export const terminalConstitucion = (_city: City): Hito => ({
  id: 'terminal-constitucion', ...O, radio: 58, cercania: 0.6, manzanas: [],
  luces: TECHOS.flatMap((x) => [-5.3, 5.3].map((z) => ({ ...alMundo(O, x, z), radius: 16, color: '#ffe2b0', power: 0.8 }))),
  lejos(k) { terminal(k, false) },
  *cerca(k) { terminal(k, true); yield },
})
export const solidosDeLaTerminal = (): Box[] => [
  ...BUSES.flatMap(([x, z]) => cuadros(O, x - 5.7, x + 5.7, z - 1.25, z + 1.25)),
  ...ANDENES.flatMap((z) => TECHOS.flatMap((x) => [-12, -6, 0, 6, 12].flatMap((i) => cuadros(O, x + i - 0.12, x + i + 0.12, z - 0.12, z + 0.12)))),
]
