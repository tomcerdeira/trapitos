import type { FarData } from './far'
import type { KitType, ShopLight } from './kitplan'
import type { MeshData } from './mesher'
import type { SourceBlock } from './plan'

export type Ask =
  | { type: 'init'; blocks: SourceBlock[]; avenues: Float32Array }
  | { type: 'block'; id: number }
  | { type: 'cell'; key: string; x: number; z: number; ids: number[] }
  | { type: 'far'; key: string; x: number; z: number; ids: number[] }
  | { type: 'surfaces'; size: number; images: ImageBitmap[]; art: ImageBitmap[] }

export interface BlockAnswer { type: 'block'; id: number; mesh: MeshData; kit: [KitType, Float32Array][]; lights: ShopLight[] }
export interface CellAnswer { type: 'cell'; key: string; x: number; z: number; mesh: MeshData }
export interface FarAnswer { type: 'far'; key: string; x: number; z: number; data: FarData }
interface SurfacesAnswer { type: 'surfaces'; size: number; data: Uint8Array<ArrayBuffer> }
export type Answer = BlockAnswer | CellAnswer | FarAnswer | SurfacesAnswer
