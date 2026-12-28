import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { SMALL } from '../core/device'
import { spread } from '../core/spread'
import { fromFiles } from '../files'
import cleanFace from '../people/cara.webp?url'
import { Cloth } from '../people/cloth'
import { fitClip } from '../people/motion'
import { Head, Outfit } from '../people/outfit'
import { hairstyle } from '../people/peinados'
import { hairMaterial } from '../people/pelo'
import { Features } from '../people/rasgos'
import { Rig, SIDES, detach } from '../people/rig'
import { HAIRS, type Persona, REACH, isWoman } from '../persona'

/** The camera that took street.webp. */
const STREET = { width: 1920, height: 1080, fov: 41, far: 4.206, up: 1, tilt: 0.0382, side: 0.0313 }
const PIECE = [670, 200, 640, 820] as const
const TEXTURE = SMALL ? 512 : 1024
const FRAME_MS = 1000 / 30
const SLOW_FRAME_MS = 45
const SMILE = 2
const PIXEL_BOUND = 2_400_000

export type View = 'body' | 'head'

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const load = () => Promise.all([
  fromFiles('trapito.glb', (url) => gltf.loadAsync(url)),
  fromFiles('clips.glb', (url) => gltf.loadAsync(url)),
  new THREE.TextureLoader().loadAsync(cleanFace),
])
let files: ReturnType<typeof load> | null = null
export function warm(): void {
  files ??= load()
  files.catch(() => { files = null })
}

export async function openStudio(canvas: HTMLCanvasElement) {
  const mine = files ?? load()
  files = null // a studio changes its files, and a failed load must not stay
  const [person, moves, clean] = await mine
  clean.flipY = false
  clean.colorSpace = THREE.SRGBColorSpace
  clean.anisotropy = 4

  const { meshes, bones } = detach(person.scene)
  const part = (name: string) => meshes.find((m) => (m.material as THREE.Material).name.includes(name))!
  const [bodyMesh, headMesh] = [part('body'), part('head')]
  const outfit = new Outfit(bodyMesh, TEXTURE)
  await spread(outfit.change({}, 0))
  const whole = headMesh.geometry
  const face = new Head(headMesh, 64)
  const hair = new THREE.Mesh(new THREE.BufferGeometry(), hairMaterial())
  const features = new Features(headMesh, bodyMesh, whole, clean, (bodyMesh.material as THREE.MeshStandardMaterial).roughnessMap!, hair.material, TEXTURE)

  for (const m of [bodyMesh, headMesh]) (m.material as THREE.Material).side = THREE.DoubleSide
  const rig = new Rig(bones)
  const cloth = new Cloth()
  const trapito = new THREE.Group().add(...meshes, hair, cloth.group)
  const skull = rig.id('Head'), ahead = rig.rot[skull].clone(), rest = ahead.clone().invert(), facing = new THREE.Quaternion()
  const mixer = new THREE.AnimationMixer(bones)
  mixer.clipAction(fitClip(rig, moves.animations.find((c) => c.name === 'idle')!)).play()

  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xffe0bd, 2.6)
  sun.position.set(1.6, 2.6, 3.4)
  const lamp = new THREE.DirectionalLight(0xffb469, 1.7)
  lamp.position.set(-3, 2.6, -1.6)
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadow(), transparent: true, depthWrite: false }))
  shade.position.set(0, 0.004, -0.03)
  scene.add(trapito, shade, sun, lamp, new THREE.HemisphereLight(0xcfdcf2, 0xc98d6a, 1.25))

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  let ratio = Math.min(2, devicePixelRatio)
  const camera = new THREE.PerspectiveCamera(STREET.fov, 16 / 9, 0.1, 20)
  camera.position.set(0, STREET.up, STREET.far)

  let persona: Persona | null = null
  let frameOf: readonly [number, number, number, number, number, number] = [16, 9, 0, 0, 16, 9]
  let close = 0, aim = 0, turn = 0, spin = 0
  const hand = new THREE.Vector3(), down = new THREE.Vector3(), wind = new THREE.Vector2(0.5, 0.2), gaze = new THREE.Vector3(0.136, 0, 1), front = new THREE.Vector3(0, 0, 1), origin = new THREE.Vector3()

  function pose(dt: number, t: number) {
    rig.restore()
    mixer.update(dt)
    rig.save()
    const wide = persona ? 1 + 0.1 * persona.muscle / REACH - (isWoman(persona) ? 0.3 : 0) : 1
    for (const side of SIDES) rig.bones[rig.arm[side].a].position.multiplyScalar(wide)
    rig.fk()
    rig.place(skull, facing.copy(rig.rot[skull]).slerp(ahead, 0.8))
    const open = persona ? (0.17 * Math.max(0, persona.weight) + 0.1 * Math.max(0, persona.muscle)) / REACH : 0
    for (const [side, way] of [['L', 1], ['R', -1]] as const) rig.turn(rig.arm[side].a, front, way * open)
    bones.updateMatrixWorld(true)
    hair.position.copy(rig.pos[skull])
    hair.quaternion.multiplyQuaternions(rig.rot[skull], rest)
    face.express(t, null, 0, 0, gaze, Math.max(dt, 0.001))
    if (persona && isWoman(persona)) headMesh.morphTargetInfluences![SMILE] = 0.5
    rig.gripPoint('R', hand, down)
    cloth.update(dt || 0.016, t, hand, down, 0, [], 0, wind)
    cloth.draw(origin, 0)
  }

  function render() {
    const tall = trapito.scale.y
    const [w, h, x, y, cw, ch] = frameOf
    const eyes = (rig.pos[skull].y + 0.075) * tall
    camera.setViewOffset(w, h, x, y, cw, ch)
    camera.rotation.set(THREE.MathUtils.lerp(STREET.tilt, Math.atan2(eyes - STREET.up, STREET.far), close), THREE.MathUtils.lerp(STREET.side, 0, close), 0, 'YXZ')
    const room = Math.min(ch, cw * 1.05) / h
    camera.zoom = THREE.MathUtils.lerp(1, 0.62 * room / (0.29 * tall / (2 * STREET.far * Math.tan(STREET.fov * Math.PI / 360))), close)
    camera.updateProjectionMatrix()
    trapito.rotation.y = 0.2 * (1 - close) + turn
    shade.visible = close < 0.6
    renderer.render(scene, camera)
  }

  let playing = false, before = 0, clock = 0, late = 0, id = 0
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  function tick(now: number) {
    if (!playing) return
    id = requestAnimationFrame(tick)
    if (now - before < FRAME_MS - 4) return
    const dt = Math.min(0.1, (now - before) / 1000)
    late = now - before > SLOW_FRAME_MS ? late + 1 : 0
    if (late > 20 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); late = 0; renderer.setPixelRatio(ratio) }
    before = now
    const k = calm ? 1 : 1 - Math.exp(-dt * 7)
    close += (aim - close) * k
    turn += (spin - turn) * (calm ? 1 : 1 - Math.exp(-dt * 14))
    if (!calm) { clock += dt; pose(dt, clock) }
    render()
  }
  const run = () => {
    cancelAnimationFrame(id)
    playing = !document.hidden
    before = performance.now()
    if (playing) id = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', run)
  canvas.addEventListener('webglcontextrestored', run)
  mixer.setTime(0.4)
  rig.save()
  for (let i = 0; i < 30; i++) pose(0, 0.4)
  await renderer.compileAsync(scene, camera)

  return {
    place(street: DOMRect, box: DOMRect) {
      frameOf = [street.width, street.height, box.left - street.left, box.top - street.top, box.width, box.height]
      ratio = Math.min(ratio, Math.sqrt(PIXEL_BOUND / (box.width * box.height)))
      renderer.setPixelRatio(ratio)
      renderer.setSize(box.width, box.height, false)
      render()
    },
    wear(p: Persona) {
      persona = p
      features.wear(p)
      const shape = hairstyle(HAIRS[p.hair], isWoman(p))
      hair.visible = !!shape
      if (shape) hair.geometry = shape
      trapito.scale.setScalar(1 + 0.09 * p.height / REACH - (isWoman(p) ? 0.06 : 0))
      if (calm) { pose(0, 0.4); render() }
    },
    show(view: View) { aim = view === 'head' ? 1 : 0; spin = 0 },
    rotate(by: number) { spin += by },
    run,
    async photo(): Promise<Blob> {
      const [x, y, w, h] = PIECE
      playing = false
      cancelAnimationFrame(id)
      ;[close, turn] = [0, 0]
      frameOf = [STREET.width, STREET.height, x, y, w, h]
      renderer.setPixelRatio(1)
      renderer.setSize(w, h, false)
      pose(0, 0.4)
      render()
      return new Promise((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('No picture')), 'image/webp', 0.86))
    },
    close() {
      playing = false
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', run)
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
export type Studio = Awaited<ReturnType<typeof openStudio>>

function shadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!, fade = g.createRadialGradient(64, 64, 6, 64, 64, 62)
  for (const [at, a] of [[0, 0.62], [0.35, 0.4], [0.7, 0.1], [1, 0]]) fade.addColorStop(at, `rgba(22,12,16,${a})`)
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
