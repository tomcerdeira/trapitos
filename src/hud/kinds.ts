import type { Blip } from './types'

export type Kind = Blip['kind']
export interface Look { color: string; shape: 'cuadro' | 'punto' | 'rombo' | 'triangulo'; edge: boolean }

export const KINDS: Record<Kind, Look> = {
  lugar: { color: '#6fe3a1', shape: 'cuadro', edge: false },
  busca: { color: '#ffffff', shape: 'punto', edge: false },
  cliente: { color: '#ffc944', shape: 'punto', edge: true },
  chorro: { color: '#ff5a4a', shape: 'triangulo', edge: true },
  policia: { color: '#5b9bff', shape: 'punto', edge: true },
  grua: { color: '#ff9b3d', shape: 'triangulo', edge: true },
  mision: { color: '#ffc944', shape: 'rombo', edge: true },
  jefe: { color: '#d9a2ff', shape: 'rombo', edge: true },
  novia: { color: '#ff7fa5', shape: 'rombo', edge: true },
  camisa: { color: '#6db9f2', shape: 'punto', edge: true },
  chaleco: { color: '#ff8a3d', shape: 'punto', edge: true },
  esquina: { color: '#f6eedd', shape: 'cuadro', edge: true },
  esquinaCamisa: { color: '#6db9f2', shape: 'cuadro', edge: true },
  esquinaChaleco: { color: '#ff8a3d', shape: 'cuadro', edge: true },
  objeto: { color: '#8df0b0', shape: 'rombo', edge: true },
  kiosco: { color: '#9bd6f5', shape: 'cuadro', edge: true },
}
