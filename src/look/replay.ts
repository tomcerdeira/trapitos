import * as THREE from 'three'
import { SMALL } from '../core/device'
import { Pass, target } from './fullscreen'

const FPS = SMALL ? 10 : 15
const EDGE = SMALL ? 224 : 384
const INSET = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFrame;
uniform float uProgress;
void main() {
  vec2 edge = min(vUv, 1.0 - vUv) * vec2(textureSize(uFrame, 0));
  vec3 color = texture2D(uFrame, vUv).rgb;
  if (min(edge.x, edge.y) < 2.0) color = vec3(0.95);
  if (edge.y < 4.0 && vUv.y < 0.5 && vUv.x < uProgress) color = vec3(1.0, 0.72, 0.18);
  gl_FragColor = vec4(color, 1.0);
}`

export class Replay {
  private frames: THREE.WebGLRenderTarget[] = []
  private inset = new Pass(INSET, { uFrame: { value: null as THREE.Texture | null }, uProgress: { value: 0 } })
  private recording = false
  private elapsed = 0
  private playback = -1
  private viewport = new THREE.Vector4()

  record(active: boolean, playing: boolean) {
    this.recording = active && playing
    if (!playing || (!active && this.playback < 0)) this.clear()
  }

  play() {
    if (this.playback < 0 && this.frames.length >= 3) this.playback = 0
  }

  private clear() {
    for (const frame of this.frames) frame.dispose()
    this.frames.length = 0
    this.inset.u.uFrame.value = null
    this.playback = -1
    this.elapsed = 0
  }

  draw(r: THREE.WebGLRenderer, dt: number, final: Pass<Record<string, THREE.IUniform>>) {
    if (!dt || (!this.recording && this.playback < 0)) return
    const { width, height } = r.domElement
    const scale = EDGE / Math.max(width, height)
    const w = Math.round(width * scale), h = Math.round(height * scale)
    const first = this.frames[0]
    if (first && (first.width !== w || first.height !== h)) this.clear()
    this.elapsed += dt
    if (this.playback === 0 || (this.playback < 0 && this.recording && this.elapsed >= 1 / FPS)) {
      const frame = this.frames.length >= FPS ? this.frames.shift()! : target(w, h, { type: THREE.UnsignedByteType })
      final.draw(r, frame)
      r.setRenderTarget(null)
      this.frames.push(frame)
      this.elapsed %= 1 / FPS
    }
    if (this.playback < 0) return
    const progress = this.playback / 1.35
    this.inset.u.uFrame.value = this.frames[Math.floor(progress * this.frames.length)].texture
    this.inset.u.uProgress.value = progress
    r.getViewport(this.viewport)
    r.setViewport(width * 0.02, height * 0.36, width * 0.27, height * 0.27)
    this.inset.draw(r, null)
    r.setViewport(this.viewport)
    this.playback += dt
    if (this.playback >= 1.35) this.clear()
  }
}
