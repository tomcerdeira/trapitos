import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { fromFiles } from '../files'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export const FOLK = ['m01', 'm08', 'm14', 'm16', 'm18', 'f01', 'f08', 'f12', 'chorro', 'rival', 'policia'] as const
export type FolkName = (typeof FOLK)[number]
export type ExtraClip = 'festejo' | 'canchero'

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const load = (file: string) => fromFiles(`gente-${file}.glb`, (url) => gltf.loadAsync(url))

let extras: Promise<Map<string, THREE.AnimationClip>> | null = null
/** Clips that are not in the main load. Downloaded once, when the first character is created. */
export function extraClips(): Promise<Map<string, THREE.AnimationClip>> {
  extras ??= load('clips').then((g) => new Map(g.animations.map((c) => [c.name, c])))
  return extras
}
export async function folkModel(name: FolkName): Promise<THREE.Group> {
  const { scene } = await load(name)
  return scene
}
