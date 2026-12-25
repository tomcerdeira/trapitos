import type { Barrio } from './rules'

export type ProductoId = 'speed' | 'fernandito' | 'vino' | 'cerveza' | 'mortadela' | 'ibuprofeno'
export interface Producto { id: ProductoId; name: string; note: string; cost: number; energy: number; peeSooner: number }

export const PRODUCTOS: readonly Producto[] = [
  { id: 'speed', name: 'Speed', note: 'Te late hasta el trapo.', cost: 2200, energy: 0.6, peeSooner: 30 },
  { id: 'fernandito', name: 'Fernandito', note: 'Setenta treinta, como Dios manda.', cost: 1600, energy: 0.45, peeSooner: 50 },
  { id: 'vino', name: 'Vino en cartón', note: 'Cosecha de la semana pasada.', cost: 1100, energy: 0.35, peeSooner: 70 },
  { id: 'cerveza', name: 'Cerveza', note: 'La última fría de la heladera.', cost: 1000, energy: 0.3, peeSooner: 50 },
  { id: 'mortadela', name: 'Sánguche de mortadela', note: 'Con queso. Te deja como nuevo.', cost: 2600, energy: 0.8, peeSooner: 0 },
  { id: 'ibuprofeno', name: 'Ibuprofeno 600', note: 'Cura todo, dicen.', cost: 600, energy: 0.2, peeSooner: 0 },
]
export const producto = (id: ProductoId): Producto => PRODUCTOS.find((p) => p.id === id)!
export const precioKiosco = (p: Producto, b: Barrio): number => Math.round((p.cost * b.mult) / 100) * 100

export interface Autor { red: 'instagram' | 'x'; user: string }
export const PERFIL: Record<Autor['red'], { red: string; url: string }> = { instagram: { red: 'Instagram', url: 'https://www.instagram.com/' }, x: { red: 'X', url: 'https://x.com/' } }
export const AUTORES: readonly Autor[] = ['kev_bentancur', 'alan_flores88', 'jereemias.nahuell', 'gabriel10barbieri', 'altomare.mauro', 'lea.torrez.g', 'fantaguzzi.oficial'].map((user) => ({ red: 'instagram', user }))
