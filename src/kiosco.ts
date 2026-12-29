import type { Barrio } from './rules'

export type ProductoId = 'speed' | 'fernandito' | 'vino' | 'cerveza' | 'mortadela' | 'ibuprofeno'
export interface Producto { id: ProductoId; name: string; note: string; cost: number; energy: number; /** Seconds until you need to pee. */ pee?: number }

export const PRODUCTOS: readonly Producto[] = [
  { id: 'speed', name: 'Speed', note: 'Te late hasta el trapo.', cost: 2200, energy: 0.6, pee: 80 },
  { id: 'fernandito', name: 'Fernandito', note: 'Setenta treinta, como Dios manda.', cost: 1600, energy: 0.45, pee: 60 },
  { id: 'vino', name: 'Vino en cartón', note: 'Cosecha de la semana pasada.', cost: 1100, energy: 0.35, pee: 40 },
  { id: 'cerveza', name: 'Cerveza', note: 'La última fría de la heladera.', cost: 1000, energy: 0.3, pee: 60 },
  { id: 'mortadela', name: 'Sánguche de mortadela', note: 'Con queso. Te deja como nuevo.', cost: 2600, energy: 0.8 },
  { id: 'ibuprofeno', name: 'Ibuprofeno 600', note: 'Cura todo, dicen.', cost: 600, energy: 0.2 },
]
export const producto = (id: ProductoId): Producto => PRODUCTOS.find((p) => p.id === id)!
export const precioKiosco = (p: Producto, b: Barrio): number => Math.round((p.cost * b.mult) / 100) * 100
