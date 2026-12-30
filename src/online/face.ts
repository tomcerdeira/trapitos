import * as THREE from 'three'
import type { Player } from '../people/types'

const SIZE = 96
const DISTANCE = 1.5

const scene = new THREE.Scene()
const lamps = new THREE.Group()
const key = new THREE.DirectionalLight(0xfff1da, 2.6), rim = new THREE.DirectionalLight(0xffebc5, 1.6)
key.position.set(-2, 2.5, 4)
rim.position.set(3, 2, -2)
lamps.add(key, key.target, rim, rim.target)
scene.add(lamps, new THREE.HemisphereLight(0xf1f7ff, 0xffe2ca, 1.6))
const camera = new THREE.PerspectiveCamera(12.5, 1, 0.1, 10)
const at = new THREE.Vector3()
const srgb = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255 <= 0.0031308 ? 12.92 * i / 255 : 1.055 * (i / 255) ** (1 / 2.4) - 0.055))

/** A small picture with the renderer of the game and lights of its own. */
async function draw(renderer: THREE.WebGLRenderer, root: THREE.Object3D, aim: () => void): Promise<string> {
  await renderer.compileAsync(root, camera, scene)
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 })
  const { parent } = root
  const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha()
  const pixels = new Uint8Array(SIZE * SIZE * 4)
  aim()
  try {
    scene.add(root)
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, camera)
  } finally {
    if (parent) parent.add(root)
    else root.removeFromParent()
    renderer.setRenderTarget(before)
    renderer.setClearAlpha(alpha)
  }
  try { await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE, pixels) } finally { target.dispose() }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const g = canvas.getContext('2d')!, image = g.createImageData(SIZE, SIZE)
  for (let i = 0; i < pixels.length; i++) {
    const row = Math.floor(i / 4 / SIZE), from = i + (SIZE - 1 - 2 * row) * SIZE * 4 // the renderer starts at the bottom
    image.data[i] = i % 4 === 3 ? pixels[from] : srgb[pixels[from]]
  }
  g.putImageData(image, 0, 0)
  return canvas.toDataURL('image/webp', 0.85)
}

export const drawFace = (renderer: THREE.WebGLRenderer, actor: Player) => draw(renderer, actor.root, () => {
  actor.headAt(at)
  lamps.position.copy(at)
  lamps.rotation.y = actor.heading
  camera.position.set(at.x + Math.sin(actor.heading) * DISTANCE, at.y + 0.1, at.z + Math.cos(actor.heading) * DISTANCE)
  camera.lookAt(at.x, at.y + 0.07, at.z)
})

export const drawThing = (renderer: THREE.WebGLRenderer, root: THREE.Object3D) => draw(renderer, root, () => {
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3())
  box.getCenter(at)
  lamps.position.copy(at)
  lamps.rotation.y = 0
  camera.position.copy(at)
  camera.position.z += size.z / 2 + Math.max(size.x, size.y) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  camera.lookAt(at)
})
