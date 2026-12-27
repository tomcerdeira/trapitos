import type { FarData } from './far'
import type { KitType, ShopLight } from './kitplan'
import type { MeshData } from './mesher'
import type { SourceBlock } from './plan'

interface FarAsk<T = 'far'> { type: T; key: string; x: number; z: number; ids: number[] }
export type Ask =
  | { type: 'init'; blocks: SourceBlock[]; avenues: Float32Array }
  | { type: 'block'; id: number }
  | { type: 'cell'; key: string; x: number; z: number; ids: number[] }
  | FarAsk
  | FarAsk<'fine'>
  | { type: 'surfaces'; size: number; images: ImageBitmap[]; art: ImageBitmap[] }

export interface BlockAnswer { type: 'block'; id: number; mesh: MeshData; kit: [KitType, Float32Array][]; lights: ShopLight[] }
export interface CellAnswer { type: 'cell'; key: string; x: number; z: number; mesh: MeshData }
/** 'far' holds the two simple shapes of a cell, which stay. 'fine' holds the detailed one, which comes and goes. */
export interface FarAnswer<T = 'far' | 'fine'> { type: T; key: string; x: number; z: number; data: FarData }
interface SurfacesAnswer { type: 'surfaces'; size: number; data: Uint8Array<ArrayBuffer> }
export type Answer = BlockAnswer | CellAnswer | FarAnswer<'far'> | FarAnswer<'fine'> | SurfacesAnswer
