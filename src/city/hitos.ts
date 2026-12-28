import type { Box } from '../cars/types'
import type { Glow, System } from '../core/types'
import type { City } from './city'
import { abasto } from './hitos/abasto'
import { columnas, puenteAvellaneda, rampaNorte, rampaSur } from './hitos/avellaneda'
import { parqueDelBajo, solidosDelBajo } from './hitos/bajo'
import { bombonera } from './hitos/bombonera'
import { cabildo } from './hitos/cabildo'
import { caminito, solidosDeCaminito } from './hitos/caminito'
import { catedral } from './hitos/catedral'
import { cementerio } from './hitos/cementerio'
import { teatroColon } from './hitos/colon'
import { congreso } from './hitos/congreso'
import { constitucion } from './hitos/constitucion'
import { correo, plazaDelCorreo } from './hitos/correo'
import { derecho, solidosDeDerecho } from './hitos/derecho'
import { floralis } from './hitos/floralis'
import { inmobiliaria } from './hitos/inmobiliaria'
import { kavanagh } from './hitos/kavanagh'
import { docks } from './hitos/madero'
import { mataderos, solidosDeMataderos } from './hitos/mataderos'
import { monumentos, parqueColon, plazaDeMayo } from './hitos/mayo'
import { mercadoSanTelmo } from './hitos/mercado'
import { monumental } from './hitos/monumental'
import { nunez } from './hitos/nunez'
import { obelisco } from './hitos/obelisco'
import { planetario } from './hitos/planetario'
import { puenteDeLaMujer } from './hitos/puenteMujer'
import { retiroMitre } from './hitos/retiro'
import { retiroNorte } from './hitos/retiroNorte'
import { casaRosada } from './hitos/rosada'
import { plazaDorrego } from './hitos/santelmo'
import { createSitios } from './hitos/sitios'
import { solidosDeLaTerminal, terminalConstitucion } from './hitos/terminal'
import { torreMonumental } from './hitos/torreMonumental'
import { barolo } from './hitos/torres'
import { transbordador } from './hitos/transbordador'
import { aeroparque, diques, playas } from './terrain/lugares'

const TODOS = [
  obelisco, transbordador, puenteAvellaneda, rampaNorte, rampaSur, caminito, bombonera, mercadoSanTelmo, plazaDorrego, planetario, monumental, nunez, floralis, cementerio,
  puenteDeLaMujer, ...docks, mataderos, teatroColon, congreso, casaRosada, plazaDeMayo, cabildo, catedral, parqueColon, parqueDelBajo, barolo, inmobiliaria, kavanagh, torreMonumental, constitucion, terminalConstitucion, retiroMitre, retiroNorte, correo, plazaDelCorreo, derecho, abasto,
]

export function createHitos(city: City): System & { skip: Set<number>; glows(): Glow[]; solids: Box[] } {
  const hitos = TODOS.flatMap((f) => f(city))
  const manzanas = [...hitos.flatMap((h) => h.manzanas), ...diques(city), ...playas(city), aeroparque(city)]
  return Object.assign(createSitios(hitos, 'hitos'), { skip: new Set(manzanas.map((b) => b.id)), solids: [...columnas(city), ...monumentos(city), ...solidosDelBajo(), ...solidosDeMataderos(), ...solidosDeCaminito(), ...solidosDeDerecho(), ...solidosDeLaTerminal()] })
}
