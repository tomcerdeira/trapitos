import * as THREE from 'three'
import { SMALL } from './device'

export const SCALE = SMALL ? 0.5 : 1

/** Frees the picture once the GPU has it. Only for a texture with one renderer that nobody draws or reads again. */
export function sent<T extends THREE.Texture>(t: T): T {
  t.onUpdate = () => {
    const image = t.image as HTMLCanvasElement | { data: unknown }
    if (image instanceof HTMLCanvasElement) image.width = image.height = 0
    else image.data = null
  }
  return t
}

export function inked(fonts: readonly string[], draw: () => void, done: () => void) {
  const ready = fonts.every((f) => document.fonts.check(f))
  draw()
  if (ready) done()
  else void Promise.all(fonts.map((f) => document.fonts.load(f))).then(() => { draw(); done() })
}
