import * as THREE from 'three'
import { SMALL } from '../core/device'
import type { Quality } from '../core/types'
import { Pass, passes, target } from './fullscreen'
import type { Grade } from './grade'
import { ADAPT, AIR, AIR_BLUR, AO, AO_BLUR, DEPTH, DOWN, FINAL, FOCUS, METER, UP } from './postShaders'
import { Replay } from './replay'

type Tex = THREE.IUniform<THREE.Texture | null>
const tex = (): Tex => ({ value: null })
const v2 = () => ({ value: new THREE.Vector2() })
const num = (value = 0) => ({ value })

// Same samples and formats on all levels: changing them forces the GPU to rebuild every material, seconds of pause.
const SAMPLES = SMALL ? 2 : 4
const SLICES: Record<Quality, number> = { alta: 3, media: 2, baja: 2, minima: 0 }
const LEVELS: Record<Quality, number> = { alta: 6, media: 5, baja: 4, minima: 3 }

const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
WHITE.needsUpdate = true

interface PostInput { camera: THREE.PerspectiveCamera; dt: number; quality: Quality; grade: Grade; focus: number | null; shadows: THREE.DirectionalLight[]; sunAir: number; lampAir: number; sharp: number; snap: boolean }

export class Post {
  readonly replay = new Replay()
  scene!: THREE.WebGLRenderTarget
  private depth!: THREE.WebGLRenderTarget
  private ao!: THREE.WebGLRenderTarget[]
  private air!: THREE.WebGLRenderTarget[]
  private focus: THREE.WebGLRenderTarget | null = null
  private bloom: THREE.WebGLRenderTarget[] = []
  private meter = target(64, 64, { mips: true })
  private exposure = [target(1, 1, { filter: THREE.NearestFilter }), target(1, 1, { filter: THREE.NearestFilter })]
  private range = v2()
  private proj = v2()
  private p = {
    depth: new Pass(DEPTH, { uDepth: tex(), uRange: this.range }),
    ao: new Pass(AO, { uDepth: tex(), uPx: v2(), uProj: this.proj, uSlices: num(2) }),
    aoBlur: new Pass(AO_BLUR, { uSrc: tex(), uDepth: tex(), uPx: v2() }),
    air: new Pass(AIR, { uDepth: tex(), uShadowB: tex(), uShadowC: tex(), uMatB: { value: new THREE.Matrix4() }, uMatC: { value: new THREE.Matrix4() }, uCamera: { value: new THREE.Matrix4() }, uProj: this.proj, uSunAir: num(), uLampAir: num() }),
    airBlur: new Pass(AIR_BLUR, { uSrc: tex(), uPx: v2() }),
    down: new Pass(DOWN, { uSrc: tex(), uExposure: tex(), uPx: v2(), uCut: num() }),
    up: new Pass(UP, { uSrc: tex(), uPx: v2(), uGain: num(1) }, THREE.CustomBlending),
    meter: new Pass(METER, { uSrc: tex() }),
    adapt: new Pass(ADAPT, { uMeter: tex(), uPrev: tex(), uRate: num(1), uKey: num(0.2), uMin: num(0.4), uMax: num(3) }),
    focus: new Pass(FOCUS, { uSrc: tex(), uDepth: tex(), uRange: this.range, uFocus: num(5), uAspect: num(1), uSamples: num(16) }),
    final: new Pass(FINAL, { uSrc: tex(), uDepth: tex(), uAo: tex(), uAir: tex(), uBloom: tex(), uExposure: tex(), uPx: v2(), uRange: this.range, uAirOn: num(), uBloomGain: num(), uSharp: num(), uSlope: { value: new THREE.Color() }, uShadowTint: { value: new THREE.Color() }, uLightTint: { value: new THREE.Color() }, uPower2: num(1), uSat: num(1) }),
  }
  private size = { w: 0, h: 0, q: '' }

  constructor(private r: THREE.WebGLRenderer) {
    Object.assign(this.p.up.material, { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
  }

  resize(w: number, h: number, q: Quality) {
    if (this.size.w === w && this.size.h === h && this.size.q === q) return
    if (!this.scene) this.build(w, h)
    this.size = { w, h, q }
    this.scene.setSize(w, h)
    this.depth.setSize(w >> 1, h >> 1)
    this.ao.forEach((t) => t.setSize(w >> 1, h >> 1))
    this.air.forEach((t) => t.setSize(w >> 2, h >> 2))
    this.focus?.setSize(w, h)
    this.bloom.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
  }
  private build(w: number, h: number) {
    const compact = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } as const
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: SAMPLES, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) })
    this.depth = target(w / 2, h / 2, { type: THREE.FloatType, format: THREE.RedFormat, filter: THREE.NearestFilter })
    const byte = { type: THREE.UnsignedByteType, format: THREE.RedFormat }
    this.ao = [target(w / 2, h / 2, byte), target(w / 2, h / 2, byte)]
    this.air = [target(w / 4, h / 4), target(w / 4, h / 4)]
    this.bloom = Array.from({ length: LEVELS.alta }, (_, i) => target(w >> (i + 1), h >> (i + 1), compact))
  }

  request() { for (const p of passes) p.compile(this.r, p.material === this.p.final.material ? null : this.scene) }

  render(o: PostInput) {
    const { camera: c, quality } = o
    this.range.value.set(c.near, c.far)
    const tan = Math.tan((c.fov * Math.PI) / 360) / c.zoom
    this.proj.value.set(tan * c.aspect, tan)
    if (SLICES[quality]) {
      this.p.depth.u.uDepth.value = this.scene.depthTexture
      this.p.depth.draw(this.r, this.depth)
      this.drawAo(quality)
    }
    const air = (quality === 'alta' || quality === 'media') && (o.sunAir > 0 || o.lampAir > 0)
    if (air) this.drawAir(o)
    const source = this.drawFocus(o)
    this.measure(source, o)
    this.drawBloom(source, o.grade.bloom, quality)
    this.finish(source, o, air)
  }
  private drawAo(q: Quality) {
    const { ao, aoBlur } = this.p
    const { width, height } = this.depth
    ao.u.uDepth.value = aoBlur.u.uDepth.value = this.depth.texture
    ao.u.uPx.value.set(1 / width, 1 / height)
    aoBlur.u.uPx.value.set(1 / width, 1 / height)
    ao.u.uSlices.value = SLICES[q]
    ao.draw(this.r, this.ao[0])
    aoBlur.u.uSrc.value = this.ao[0].texture
    aoBlur.draw(this.r, this.ao[1])
  }
  private drawAir(o: PostInput) {
    const { u } = this.p.air
    const [, b, c] = o.shadows
    u.uDepth.value = this.depth.texture
    u.uShadowB.value = b.shadow.map?.depthTexture ?? null
    u.uShadowC.value = c.shadow.map?.depthTexture ?? null
    u.uMatB.value.copy(b.shadow.matrix)
    u.uMatC.value.copy(c.shadow.matrix)
    u.uCamera.value.copy(o.camera.matrixWorld)
    u.uSunAir.value = o.sunAir
    u.uLampAir.value = o.lampAir
    this.p.air.draw(this.r, this.air[0])
    this.p.airBlur.u.uSrc.value = this.air[0].texture
    this.p.airBlur.u.uPx.value.set(1 / this.air[0].width, 1 / this.air[0].height)
    this.p.airBlur.draw(this.r, this.air[1])
  }
  private drawFocus(o: PostInput): THREE.WebGLRenderTarget {
    if (o.focus === null) return this.scene
    const { w, h } = this.size
    this.focus ??= target(w, h)
    const { u } = this.p.focus
    u.uSrc.value = this.scene.texture; u.uDepth.value = this.scene.depthTexture; u.uFocus.value = o.focus; u.uAspect.value = w / h
    u.uSamples.value = SMALL || o.quality === 'minima' || o.quality === 'baja' ? 12 : 28
    this.p.focus.draw(this.r, this.focus)
    return this.focus
  }
  private measure(source: THREE.WebGLRenderTarget, o: PostInput) {
    this.p.meter.u.uSrc.value = source.texture
    this.p.meter.draw(this.r, this.meter)
    const { u } = this.p.adapt
    u.uMeter.value = this.meter.texture; u.uPrev.value = this.exposure[0].texture
    u.uRate.value = o.snap ? 1 : 1 - Math.exp(-o.dt * 1.3)
    u.uKey.value = o.grade.key; u.uMin.value = o.grade.min; u.uMax.value = o.grade.max
    this.p.adapt.draw(this.r, this.exposure[1])
    this.exposure.reverse()
  }
  private drawBloom(source: THREE.WebGLRenderTarget, gain: number, q: Quality) {
    if (gain <= 0) return
    const chain = this.bloom.slice(0, LEVELS[q])
    const { down, up } = this.p
    let from = source
    chain.forEach((t, i) => {
      down.u.uSrc.value = from.texture
      down.u.uExposure.value = this.exposure[0].texture
      down.u.uPx.value.set(1 / from.width, 1 / from.height)
      down.u.uCut.value = i ? 0 : 2
      down.draw(this.r, t)
      from = t
    })
    for (let i = chain.length - 1; i > 0; i--) {
      up.u.uSrc.value = this.bloom[i].texture
      up.u.uPx.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height)
      up.u.uGain.value = 0.92
      up.draw(this.r, this.bloom[i - 1])
    }
  }
  private finish(source: THREE.WebGLRenderTarget, o: PostInput, air: boolean) {
    const { u } = this.p.final
    u.uSrc.value = source.texture; u.uDepth.value = this.scene.depthTexture; u.uAo.value = SLICES[o.quality] ? this.ao[1].texture : WHITE; u.uAir.value = this.air[1].texture
    u.uBloom.value = this.bloom[0].texture; u.uExposure.value = this.exposure[0].texture
    u.uPx.value.set(1 / this.size.w, 1 / this.size.h)
    u.uAirOn.value = air ? 1 : 0
    u.uBloomGain.value = o.grade.bloom; u.uSharp.value = o.sharp
    u.uSlope.value.copy(o.grade.slope); u.uShadowTint.value.copy(o.grade.shadow); u.uLightTint.value.copy(o.grade.light)
    u.uPower2.value = o.grade.power; u.uSat.value = o.grade.sat
    this.p.final.draw(this.r, null)
    this.replay.draw(this.r, o.dt, this.p.final)
  }
}
