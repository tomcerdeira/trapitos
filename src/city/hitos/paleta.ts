import type { Rng } from '../../rules'
import { type Pintura, pintura } from './kit'

export const PIEDRA = pintura('#e8e1d2', 1)
export const PIEDRA_OSCURA = pintura('#a59d8e', 1)

export const MARCO = pintura('#efe8da', 0.7)
export const GRANITO = pintura('#8f8a84', 0.55)
export const HORMIGON = pintura('#c4c0b6', 1)
export const HIERRO = pintura('#2b2f31', 0.5, 0.55)
export const HIERRO_VERDE = pintura('#24382f', 0.5, 0.4)
export const ACERO = pintura('#cfd4d6', 0.24, 0.95)
export const BRONCE = pintura('#4d5a45', 0.55, 0.6)
export const MADERA = pintura('#4a2f1c', 0.65)
export const TEJA = pintura('#9a4a33', 0.9)
export const PIZARRA = pintura('#4d5459', 0.6)
export const COBRE = pintura('#7fa493', 0.7, 0.15)
export const PASTO = pintura('#c9d4a0', 1)
export const BALDOSA = pintura('#c9c2b4', 1)
export const GRAVA = pintura('#a8987c', 1)
export const FOCO = pintura('#fff3d8', 0.4, 0, '#ffdf9c', 9)
const VIDRIO = pintura('#12181c', 0.06, 0.1)
const PRENDIDOS = [pintura('#1a1d1d', 0.08, 0, '#ffb964', 1.1), pintura('#1a1d1d', 0.08, 0, '#ffd195', 0.7), pintura('#171c1f', 0.08, 0, '#ffe7c4', 1.6), pintura('#14191c', 0.08, 0, '#ff9f4a', 0.4)]

/** Vidrio de ventana: algunos quedan prendidos de noche. */
export const vidrio = (rng: Rng, parte = 0.5): Pintura => (rng() < parte ? PRENDIDOS[Math.floor(rng() * PRENDIDOS.length)] : VIDRIO)
export { VIDRIO }
