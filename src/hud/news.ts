import type { BarrioId } from '../rules'

/** Lo que cambia en cada barrio según src/rules.ts (CARS.tier) y src/play/encounters.ts. */
export const NEW_HERE: Record<BarrioId, string> = {
  boca: 'Acá arranca todo: Fiat 147, tachos y chatas.',
  mataderos: 'Nuevo acá: fletes, largos y lerdos.',
  santelmo: 'Nuevo acá: cuatro por cuatro, pagan la mitad más.',
  palermo: 'Nuevo acá: deportivos, pagan el doble.',
  nunez: 'Nuevo acá: puede caer el micro de los campeones.',
  recoleta: 'Los mismos autos, la billetera más gorda.',
  madero: 'Los mismos autos, ocho veces y media la propina.',
  obelisco: 'La última. Más propina que esta no hay.',
}
