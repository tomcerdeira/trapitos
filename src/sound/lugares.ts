import type { BarrioId } from '../rules'
import { suave } from './dsp'

export interface Clima { hours: number; rain: number; indoors?: boolean; altitude: number; crowd: number; match: number }
export interface Suceso { grupo: string; /** Average seconds between two. */ cada: number; gan: number; cerca: number; dist: readonly [number, number]; cuando: (c: Clima, noche: number) => number; tono?: number }
export const bajoTecho = (c: Clima) => 1 - suave((c.altitude - 30) / 90)
/** `pesos` multiplies the shared beds and events; anything not listed stays at 1. Wind is weighted at ground level only: in flight it is the same everywhere. */
export interface Paisaje { camas: readonly { id: string; nivel: (c: Clima, noche: number) => number }[]; sucesos: readonly Suceso[]; pesos: Readonly<Record<string, number>>; radio: number }

const s = (grupo: string, cada: number, gan: number, cerca: number, dist: readonly [number, number], cuando: Suceso['cuando'] = bajoTecho, tono?: number): Suceso => ({ grupo, cada, gan, cerca, dist, cuando, tono })
const deDia = (c: Clima, n: number) => bajoTecho(c) * (1 - n) * (1 - c.rain)
const mas = (deNoche: number) => (c: Clima, n: number) => bajoTecho(c) * (1 + (deNoche - 1) * n)
/** It sounds the same from above, until the flight has fully climbed. */
const lejano = (c: Clima) => 1 - suave((c.altitude - 250) / 400)

export const PAISAJES: Record<BarrioId, Paisaje> = {
  boca: {
    camas: [{ id: 'rio', nivel: (c) => 0.17 * bajoTecho(c) }, { id: 'tribuna', nivel: (c) => 0.62 * c.match }], radio: 1.2, pesos: { ciudad: 0.8, sirena: 0.6 },
    sucesos: [s('barco', 48, 0.5, 60, [180, 380], lejano, 0.1), s('gaviota', 11, 0.42, 14, [25, 90], (c, n) => deDia(c, n * 0.85)), s('dilata', 17, 0.32, 6, [6, 20], mas(0.4), 0.12), s('bomboLejos', 41, 0.5, 40, [110, 220], (c, n) => mas(1.3)(c, n) * (1 + 5 * c.match), 0.03), s('oleada', 11, 0.6, 60, [90, 200], (c) => c.match, 0.1), s('silbato', 16, 0.3, 40, [90, 200], (c) => c.match, 0.05)],
  },
  mataderos: {
    camas: [], radio: 0.7, pesos: { ciudad: 0.65, murmullo: 1.25, gorrion: 1.4, benteveo: 1.8, hornero: 2.4, ladrido: 1.5, bocina: 0.5, bocinaBondi: 0.6, sirena: 0.4 },
    sucesos: [s('cascos', 27, 0.5, 9, [14, 50], mas(0.3), 0.08), s('zorzal', 14, 0.3, 9, [14, 45], deDia)],
  },
  santelmo: {
    camas: [], radio: 0.5, pesos: { ciudad: 0.75, murmullo: 1.15, paloma: 2, persiana: 1.5, bocina: 0.6 },
    sucesos: [s('adoquin', 13, 0.6, 11, [16, 55], mas(0.6), 0.14), s('campanario', 62, 0.42, 50, [150, 300], lejano, 0.005), s('bandoneonLejos', 30, 0.4, 12, [26, 60], mas(1.2), 0.004)],
  },
  palermo: {
    camas: [], radio: 0, pesos: { ciudad: 0.75, murmullo: 1.3, gorrion: 1.3, bocina: 0.6, bocinaBondi: 0.6 },
    sucesos: [s('taza', 4.5, 0.26, 6, [6, 20], (c, n) => bajoTecho(c) * (1 - 0.4 * n) * Math.min(1, 0.35 + c.crowd), 0.14), s('bici', 19, 0.24, 6, [7, 24], (c, n) => bajoTecho(c) * (1 - 0.6 * n) * (1 - 0.8 * c.rain), 0.08), s('cotorra', 8, 0.32, 9, [14, 45], deDia, 0.14)],
  },
  nunez: {
    camas: [{ id: 'tribuna', nivel: (c, n) => Math.max((0.15 - 0.07 * n) * lejano(c), 0.62 * c.match) }], radio: 0.9, pesos: { murmullo: 1.1, bocina: 1.3 },
    sucesos: [s('oleada', 23, 0.55, 60, [150, 260], (c, n) => lejano(c) * (1 - 0.6 * n) + 2 * c.match, 0.1), s('silbato', 26, 0.3, 40, [130, 240], (c, n) => bajoTecho(c) * (1 - 0.6 * n) + 1.6 * c.match, 0.05), s('avion', 58, 0.6, 200, [220, 420], (c) => 1 - suave((c.altitude - 500) / 400), 0.12)],
  },
  recoleta: {
    camas: [{ id: 'fuente', nivel: (c, n) => (0.085 - 0.02 * n) * bajoTecho(c) }], radio: 0, pesos: { ciudad: 0.6, murmullo: 0.75, bocina: 0.4, bocinaBondi: 0.4, ladrido: 0.7, chirrido: 0.5, aire: 0.5, sirena: 0.5, paloma: 1.6 },
    sucesos: [s('zorzal', 9, 0.3, 9, [12, 45], deDia, 0.05), s('tacos', 15, 0.3, 7, [7, 24], mas(0.7), 0.06), s('campanario', 75, 0.34, 50, [170, 320], lejano, 0.005)],
  },
  madero: {
    camas: [{ id: 'dique', nivel: (c) => 0.13 * bajoTecho(c) }], radio: 0, pesos: { viento: 4.2, ciudad: 0.6, murmullo: 0.6, gorrion: 0.4, benteveo: 0.4, hornero: 0, ladrido: 0.3, bocina: 0.4, bocinaBondi: 0.3, persiana: 0 },
    sucesos: [s('driza', 8, 0.24, 9, [12, 45], (c) => bajoTecho(c), 0.08), s('tranvia', 34, 0.34, 20, [60, 140], mas(0.5), 0.02), s('gaviota', 28, 0.32, 14, [40, 110], deDia)],
  },
  obelisco: {
    camas: [{ id: 'avenida', nivel: (c, n) => (0.2 - 0.05 * n) * lejano(c) }], radio: 0, pesos: { ciudad: 0.9, murmullo: 1.2, bocina: 2.2, bocinaBondi: 2.2, aire: 3.2, chirrido: 1.5, sirena: 1.6, gorrion: 0.4, benteveo: 0.3, hornero: 0, ladrido: 0.2, paloma: 2, grillos: 0.2 },
    sucesos: [s('subte', 24, 0.5, 9, [7, 16], bajoTecho, 0.06)],
  },
}
