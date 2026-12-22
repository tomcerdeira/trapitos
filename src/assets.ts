import * as THREE from 'three'
import { SMALL, halve, halveMaps } from './core/device'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const MODELS = [
  'fiat147', 'p405', 'sedan', 'hatch', 'coupe', 'minivan', 'offroad', 'pickup', 'sport', 'truck', 'limo', 'campeones', 'ufo', 'bus', 'tow',
  'trapito', 'perro', 'clips',
] as const
export type ModelName = (typeof MODELS)[number] | 'barolo'

const SURFACES = ['asphalt', 'cobble', 'tiles', 'plaster', 'worn', 'chapa', 'brick', 'concrete', 'panel', 'grass'] as const
export type Surface = (typeof SURFACES)[number]

const url = (file: string) => `${import.meta.env.BASE_URL}a/${file}`
const models = new Map<ModelName, THREE.Group>()
const textures = new Map<string, THREE.Texture>()
export const clips = new Map<string, THREE.AnimationClip>()

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const images = new THREE.TextureLoader()

/** La compresión corre el origen de cada rueda: se la cuelga de un eje en su centro. */
function centerWheels(scene: THREE.Group) {
  scene.updateMatrixWorld(true)
  for (const w of scene.children.filter((o) => /^wheel\d$/.test(o.name))) {
    const axle = new THREE.Group()
    new THREE.Box3().setFromObject(w, true).getCenter(axle.position)
    axle.name = w.name
    w.name = 'rim'
    w.position.sub(axle.position)
    scene.add(axle)
    axle.add(w)
  }
}

async function loadModel(name: ModelName) {
  const g = await gltf.loadAsync(url(`${name}.glb`))
  g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true } })
  // Los autos se achican solos al armar su lámina.
  if (SMALL && name === 'trapito') await halveMaps(g.scene)
  centerWheels(g.scene)
  models.set(name, g.scene)
  for (const c of g.animations) clips.set(c.name, c)
}

async function loadTexture(key: string, color: boolean) {
  const t = await images.loadAsync(url(`${key}.webp`))
  if (SMALL) halve(t)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  textures.set(key, t)
}

type Job = () => Promise<void>
const mapJobs: Job[] = [
  () => loadModel('barolo'),
  ...SURFACES.flatMap((s) => [() => loadTexture(`${s}_d`, true), () => loadTexture(`${s}_n`, false), () => loadTexture(`${s}_r`, false)]),
]
const streetJobs: Job[] = MODELS.map((m) => () => loadModel(m))

async function run(jobs: Job[], onProgress: (f: number) => void) {
  let done = 0
  const retry = async (j: Job) => { try { await j() } catch { await j() } } // un corte de red no arruina la carga
  await Promise.all(jobs.map(async (j) => { await retry(j); onProgress(++done / jobs.length) }))
}
/** Lo que hace falta para ver el mapa. */
export const loadMap = (onProgress: (f: number) => void): Promise<void> => run(mapJobs, onProgress)
/** Autos y animaciones. */
export const loadStreet = (onProgress: (f: number) => void): Promise<void> => run(streetJobs, onProgress)

export function model(name: ModelName): THREE.Group {
  const m = models.get(name)
  if (!m) throw new Error(`Falta el modelo ${name}`)
  return m
}
export function texture(key: string): THREE.Texture {
  const t = textures.get(key)
  if (!t) throw new Error(`Falta la textura ${key}`)
  return t
}
