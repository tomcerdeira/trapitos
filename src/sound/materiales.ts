import type { BarrioId } from '../rules'
import { cama, escala, MITAD, type Receta, SOSTENIDO, uno, varios } from './catalogo'
import * as lut from './luthier'
import * as p from './paisajes'

const m = (r: Receta[]) => r.map((x) => ({ ...x, ...MITAD }))
const VIOLIN = escala('violin', 55, 87, 4, lut.violin, SOSTENIDO), HONDO = escala('hondo', 24, 44, 5, lut.hondo, MITAD), PATADA = m([uno('patada', lut.patada)])
const MURGA = [...escala('bronce', 45, 81, 4, lut.bronce, MITAD), ...m([uno('murguero', lut.murguero)]), ...varios('chapon', 2, lut.chapon), ...varios('redoblante', 2, lut.redoblante)]
const GAVIOTA = varios('gaviota', 3, p.gaviota), CAMPANAS = m(varios('campanario', 2, p.campanario))

const ESTADIO = [cama('tribuna', p.tribuna, true), ...m(varios('oleada', 2, p.oleada)), ...varios('silbato', 2, p.silbato)]

/** What each barrio adds to the common catalogue. The same id can be in several barrios. */
export const DE_BARRIO: Record<BarrioId, readonly Receta[]> = {
  boca: [cama('rio', () => p.agua(2200, 0), true), ...m([uno('barco', p.barco)]), ...GAVIOTA, ...varios('dilata', 2, p.dilata), ...m(varios('bomboLejos', 2, p.bomboLejos)), ...ESTADIO],
  mataderos: [...escala('guitarra', 40, 80, 4, lut.guitarra, MITAD), ...VIOLIN, ...m(varios('leguero', 2, lut.leguero)), ...varios('legueroAro', 2, lut.legueroAro), ...m(varios('cascos', 2, p.cascos)), ...varios('zorzal', 2, p.zorzal)],
  santelmo: [...VIOLIN, ...m(varios('adoquin', 2, p.adoquin)), ...CAMPANAS, ...m(varios('bandoneonLejos', 2, p.bandoneonLejos))],
  palermo: [...escala('rhodes', 45, 85, 4, lut.rhodes, MITAD), ...HONDO, ...PATADA, ...varios('taza', 4, p.taza), ...varios('bici', 2, p.bici), ...varios('cotorra', 3, p.cotorra)],
  nunez: [...MURGA, ...ESTADIO, ...m([uno('avion', p.avion)])],
  recoleta: [...escala('pizz', 36, 84, 4, lut.pizz, MITAD), ...VIOLIN, cama('fuente', p.fuente), ...m(varios('tacos', 2, p.tacos)), ...varios('zorzal', 2, p.zorzal), ...CAMPANAS],
  madero: [...escala('vidrio', 52, 84, 4, lut.vidrio, SOSTENIDO), ...HONDO, ...PATADA, cama('dique', () => p.agua(2205, 1), true), ...varios('driza', 2, p.driza), uno('tranvia', p.tranvia), ...GAVIOTA],
  obelisco: [...MURGA, cama('avenida', p.avenida, true), ...m([uno('subte', p.subte)])],
}
