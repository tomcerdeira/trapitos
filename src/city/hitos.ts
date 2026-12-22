import type { Glow, System } from '../core/types'
import type { City } from './city'
import { bombonera } from './hitos/bombonera'
import { caminito } from './hitos/caminito'
import { floralis } from './hitos/floralis'
import { docks, puenteDeLaMujer } from './hitos/madero'
import { mataderos } from './hitos/mataderos'
import { monumental } from './hitos/monumental'
import { obelisco } from './hitos/obelisco'
import { casaRosada, congreso, teatroColon } from './hitos/palacios'
import { planetario } from './hitos/planetario'
import { mercadoSanTelmo, plazaDorrego } from './hitos/santelmo'
import { createSitios } from './hitos/sitios'
import { barolo, cementerio, kavanagh, torreMonumental } from './hitos/torres'
import { transbordador } from './hitos/transbordador'
import { aeroparque, diques, playas } from './terrain/lugares'

const TODOS = [
  obelisco, transbordador, caminito, bombonera, mercadoSanTelmo, plazaDorrego, planetario, monumental, floralis, cementerio,
  puenteDeLaMujer, ...docks, mataderos, teatroColon, congreso, casaRosada, barolo, kavanagh, torreMonumental,
]

/** Famous places at real scale. `skip`: blocks already filled by them or the terrain. */
export function createHitos(city: City): System & { skip: Set<number>; glows(): Glow[] } {
  const hitos = TODOS.map((f) => f(city))
  const manzanas = [...hitos.flatMap((h) => h.manzanas), ...diques(city), ...playas(city), aeroparque(city)]
  return Object.assign(createSitios(hitos, 'hitos'), { skip: new Set(manzanas.map((b) => b.id)) })
}
