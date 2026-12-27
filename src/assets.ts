import * as THREE from 'three'
import { City } from './city/city'
import { fromFiles } from './files'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const MODELS = [
  'fiat147', 'p405', 'sedan', 'hatch', 'coupe', 'minivan', 'offroad', 'pickup', 'sport', 'truck',
  'trapito', 'perro', 'clips',
] as const
/** Cars of events only. They come after the title, in this order. */
export const LATE = ['limo', 'tow', 'campeones', 'ufo'] as const
export type ModelName = (typeof MODELS)[number] | (typeof LATE)[number] | 'barolo'

const SURFACES = ['asphalt', 'cobble', 'tiles', 'plaster', 'worn', 'chapa', 'brick', 'concrete', 'panel', 'grass'] as const
export type Surface = (typeof SURFACES)[number]

const models = new Map<ModelName, THREE.Group>()
const textures = new Map<string, THREE.Texture>()
export const clips = new Map<string, THREE.AnimationClip>()

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const images = new THREE.TextureLoader()

/** Compression shifts the origin of each wheel: it is hung from an axle at its center. */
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
  const g = await fromFiles(`${name}.glb`, (url) => gltf.loadAsync(url, () => line.heard(false)))
  g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true } })
  centerWheels(g.scene)
  models.set(name, g.scene)
  for (const c of g.animations) clips.set(c.name, c)
}

async function loadTexture(key: string, color: boolean) {
  const t = await fromFiles(`${key}.webp`, (url) => images.loadAsync(url))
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

/** heard(false): bytes arrive. heard(true): a file failed and will be tried again. */
export const line = { heard: (_cut: boolean) => {} }
/** Few at a time: each file ends sooner, so the bar moves and a cut loses little. */
const AT_ONCE = 6
const FAST_LINE = 15_000
const GIVE_UP = 30_000
let busy = 0
let cutAt = 0
const waiting: (() => void)[] = []
async function inTurn<T>(job: () => Promise<T>): Promise<T> {
  if (busy >= AT_ONCE) await new Promise<void>((go) => waiting.push(go))
  else busy++
  try { return await job() } finally { const next = waiting.shift(); if (next) next(); else busy-- }
}
const pause = (ms: number) => new Promise<void>((go) => { setTimeout(go, ms); addEventListener('online', () => go(), { once: true }) })
async function insist<T>(job: () => Promise<T>): Promise<T> {
  for (let wait = 500; ; wait *= 2) {
    try { const out = await inTurn(job); cutAt = 0; return out } catch (e) {
      cutAt ||= performance.now()
      const left = cutAt + GIVE_UP - performance.now()
      if (left <= 0) throw e
      line.heard(true)
      await pause(Math.min(wait, 5000, left))
    }
  }
}
async function run(jobs: Job[], onProgress: (f: number) => void) {
  let done = 0
  await Promise.all(jobs.map(async (j) => { await insist(j); onProgress(++done / jobs.length) }))
}
export const loadMap = (onProgress: (f: number) => void): Promise<void> => run(mapJobs, onProgress)
export async function loadStreet(onProgress: (f: number) => void): Promise<void> {
  await run(streetJobs, onProgress)
  // Building the cars blocks the page: a fast line gets the rest of the queue first, or it sits idle.
  if (performance.now() < FAST_LINE) for (const go of waiting.splice(0)) { busy++; go() }
}

/** Never gives up: the game goes on without this file, and each new try waits for the line. */
export async function loadLate(name: ModelName): Promise<void> {
  for (;;) try { return await insist(() => loadModel(name)) } catch (e) { console.warn(`Falta ${name}`, e); await pause(GIVE_UP) }
}

export function model(name: ModelName): THREE.Group {
  const m = models.get(name)
  if (!m) throw new Error(`Falta el modelo ${name}`)
  return m
}
/** For models that something else was built from: their shapes and pictures leave the memory. */
export function forget(names: Iterable<ModelName>) {
  for (const n of names) {
    models.get(n)?.traverse((o) => { if (o instanceof THREE.Mesh) for (const t of Object.values(o.material as THREE.Material)) if (t instanceof THREE.Texture && t.image instanceof ImageBitmap) t.image.close() })
    models.delete(n)
  }
}
export function texture(key: string): THREE.Texture {
  const t = textures.get(key)
  if (!t) throw new Error(`Falta la textura ${key}`)
  return t
}

async function bytes(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`No se pudo bajar la ciudad (${r.status})`)
  return r.arrayBuffer()
}
export async function loadCity(): Promise<City> {
  return new City(new Int16Array(await insist(() => fromFiles('city.bin', bytes))))
}
