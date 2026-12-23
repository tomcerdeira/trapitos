import type { BarrioId } from '../rules'

/** What changes in each barrio according to src/rules.ts (CARS.tier) and src/play/encounters.ts. */
export const NEW_HERE: Partial<Record<BarrioId, string>> = {
  mataderos: 'Nuevo acá: fletes, largos y lerdos.',
  santelmo: 'Nuevo acá: cuatro por cuatro, pagan la mitad más.',
  palermo: 'Nuevo acá: deportivos, pagan el doble.',
  nunez: 'Nuevo acá: puede caer el micro de los campeones.',
}
