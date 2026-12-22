import './patch'
import * as THREE from 'three'
import { SMALL } from '../core/device'
import type { Frame, Glow, Quality } from '../core/types'
import { U } from '../core/uniforms'
import { Adaptive } from './adaptive'
import { Environment } from './environment'
import { gradeAt, newGrade } from './grade'
import { gather, layerOf } from './lens'
import { Lighting } from './lighting'
import { LightMap } from './lightmap'
import { L } from './patch'
import { Post } from './post'
import { Rain } from './rain'
import { Preparer, samples } from './prepare'
import { NO_REFLECT, Reflection } from './reflection'
import { Shadows } from './shadows'
import { Sky, type SkyState } from './sky'
import type { Env, Look, Weather } from './types'
import { Veil } from './veil'

const AIR: Record<Weather, { cover: number; storm: number; rain: number }> = {
  claro: { cover: 0.56, storm: 0, rain: 0 }, nublado: { cover: 0.78, storm: 0.55, rain: 0 }, lluvia: { cover: 1, storm: 1, rain: 1 },
}
const LIGHT_CANVAS = 1_300_000
const PIXELS: Record<Quality, number> = { alta: 2_600_000, media: 1_300_000, baja: 620_000, minima: 420_000 }
/** Cuadros por prueba, y los primeros que no cuentan porque traen subidas. */
const TRIAL = { frames: 16, skip: 5 }
const { damp, smoothstep, clamp } = THREE.MathUtils

export interface LookExtras {
  /** Apagar en pruebas o durante una cinemática. */
  readonly adaptive: Adaptive
  /** Salta sin transición al clima y la hora pedidos. Para el arranque y los cortes. */
  snap(): void
  /**
   * Compila y dibuja una vez todo lo que hay en la escena, para todos los niveles, sin trabar la página. Va antes del primer cuadro.
   * Lo que nazca después con otro material o con otros atributos se compila al aparecer.
   */
  prepare(onProgress?: (f: number) => void): Promise<void>
  /** Dibuja unos cuadros de verdad y baja al nivel que la placa aguanta. `draw` hace un cuadro entero. */
  tune(draw: () => void): Promise<void>
}

/** Milisegundos por cuadro, por la mediana. Con la pestaña oculta no hay cuadros: devuelve 0. */
async function pace(draw: () => void): Promise<number> {
  const gaps: number[] = []
  let last = 0
  for (let i = 0; i < TRIAL.frames + TRIAL.skip; i++) {
    const now = await Promise.race([new Promise<number>(requestAnimationFrame), new Promise<null>((r) => setTimeout(r, 1000, null))])
    if (now === null) return 0
    if (i > TRIAL.skip) gaps.push(now - last)
    last = now
    draw()
  }
  return gaps.sort((a, b) => a - b)[gaps.length >> 1]
}

class LookImpl implements Look, LookExtras {
  readonly renderer: THREE.WebGLRenderer
  readonly env: Env
  private tier: Quality = SMALL ? 'media' : 'alta'
  readonly adaptive = new Adaptive(this.tier)
  private state: SkyState = { sun: new THREE.Vector3(), moon: new THREE.Vector3(), night: 0, cover: 0.56, storm: 0, turbidity: 2, drift: new THREE.Vector2() }
  private lighting = new Lighting(this.state)
  private grade = newGrade()
  private sky: Sky
  private around: Environment
  private shadows = new Shadows()
  private glows = new LightMap()
  private mirror = new Reflection()
  private rain = new Rain()
  private post: Post
  private veil: Veil
  private fog = new THREE.FogExp2('#fff', 0.0003)
  private wet = 0
  private flash = 0
  private flashT = 9
  private focus: number | null = null
  private css = { w: 1, h: 1 }
  private last: Frame | null = null
  private jump = true
  private was = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    this.renderer = r
    r.autoClear = false
    r.info.autoReset = false
    r.toneMapping = THREE.NoToneMapping
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.shadowMap.autoUpdate = false
    this.sky = new Sky(r, this.state)
    this.around = new Environment(this.sky)
    this.post = new Post(r)
    this.veil = new Veil(r)
    scene.background = null
    scene.fog = this.fog
    scene.environment = this.around.texture
    scene.add(this.shadows.root, this.sky.dome, this.rain.root, this.veil.root)
    camera.layers.enable(NO_REFLECT)
    camera.layers.enable(layerOf('view'))
    this.env = this.buildEnv()
    this.resize(canvas.clientWidth || 1, canvas.clientHeight || 1)
  }
  private buildEnv(): Env {
    const self = this
    let [hours, weather]: [number, Weather] = [18 + 1 / 3, 'claro']
    return {
      get hours() { return hours },
      // Un salto de más de media hora no se puede fundir: se rehace el cielo de una vez.
      set hours(v) { const h = ((v % 24) + 24) % 24; const d = Math.abs(h - hours); if (Math.min(d, 24 - d) > 0.5) self.jump = true; hours = h },
      get weather() { return weather },
      set weather(v) { weather = v },
      get wet() { return self.wet },
      get night() { return U.uNight.value },
      flash() { self.flashT = 0; self.sky.bolt.value = Math.floor(Math.random() * 900) + 1; self.aimFlash() },
      setPower(on) { U.uPower.value = on ? 1 : 0 },
    }
  }
  /** El rayo cae del lado al que mira la cámara, corrido al azar. */
  private aimFlash() {
    const d = this.sky.shared.uFlashDir.value
    if (this.last) this.last.camera.getWorldDirection(d)
    d.setY(0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, (Math.random() - 0.5) * 0.7).setY(0.2).normalize()
  }
  get quality() { return this.tier }
  set quality(q) { if (q === this.tier) return; this.tier = q; this.adaptive.reset(q); this.fit() }
  setGlows(list: readonly Glow[]) { this.glows.set(list) }
  setFocus(meters: number | null) { this.focus = meters }
  snap() { this.jump = true }

  resize(w: number, h: number) {
    this.css = { w: Math.max(1, w), h: Math.max(1, h) }
    this.fit()
  }
  private fit() {
    const light = this.tier === 'baja' || this.tier === 'minima'
    // La interfaz no va en este lienzo: achicarlo en los niveles bajos ahorra el último pase y no toca los textos.
    const ratio = Math.min(window.devicePixelRatio || 1, 2, light ? Math.sqrt(LIGHT_CANVAS / (this.css.w * this.css.h)) : 2)
    const [w, h] = [Math.round(this.css.w * ratio), Math.round(this.css.h * ratio)]
    if (this.renderer.domElement.width !== w || this.renderer.domElement.height !== h) this.renderer.setSize(w, h, false)
    const k = Math.min(1, Math.sqrt(PIXELS[this.tier] / (w * h))) * this.adaptive.scale
    const [a, b] = [Math.max(2, Math.round((w * k) / 8) * 8), Math.max(2, Math.round((h * k) / 8) * 8)]
    this.post.resize(a, b, this.tier)
    this.mirror.resize(a, b, this.tier)
  }

  async prepare(onProgress: (f: number) => void = () => {}) {
    const { renderer: r, scene, camera, post, shadows, adaptive, env } = this
    const f: Frame = this.last ?? { dt: 0, t: 0, camera, focus: camera.position.clone().setY(0), altitude: camera.position.y, quality: this.tier }
    const [enabled, hours, weather, focus] = [adaptive.enabled, env.hours, env.weather, this.focus]
    adaptive.enabled = false
    const work = new Preparer(r)
    const objects = samples(scene)
    scene.updateMatrixWorld()
    await work.request(scene, camera, objects, shadows.lights, post.scene)
    post.request()
    await work.linked((k) => onProgress(k * 0.45))
    shadows.update(f, this.tier)
    await work.warm(objects, [camera, ...shadows.lights.map((l) => l.shadow.camera)], [...shadows.lights, ...this.veil.root.children], () => {
      shadows.all()
      this.drawScene(f)
      this.mirror.warm(r, scene, camera)
    }, (k) => onProgress(0.45 + k * 0.45))
    // Cuadros enteros: cielo, lluvia, luz de faroles, desenfoque y todos los pases.
    this.focus = 6
    for (const [h, w] of [[23, 'lluvia'], [hours, weather]] as const) {
      env.hours = h; env.weather = w; this.jump = true
      if (w === weather) this.focus = focus
      this.render({ ...f, altitude: Math.min(f.altitude, 50) })
      await work.settled()
    }
    this.jump = true
    adaptive.enabled = enabled
    adaptive.hold(performance.now())
    onProgress(1)
  }

  async tune(draw: () => void) {
    const { adaptive } = this
    const on = adaptive.enabled
    adaptive.enabled = false
    let ms = await pace(draw)
    for (let next = adaptive.below(this.tier, ms); next; next = adaptive.below(this.tier, ms)) {
      const before = { tier: this.tier, ms }
      this.tier = next
      ms = await pace(draw)
      // Si bajar no mejora, el límite es la pantalla y no la placa.
      if (ms > before.ms * 0.9) { this.tier = before.tier; break }
    }
    adaptive.enabled = on
    adaptive.hold(performance.now())
  }

  render(f: Frame) {
    this.settle(f)
    this.last = f
    const next = this.adaptive.tick(performance.now(), this.tier)
    if (next) this.tier = next
    this.fit()
    this.renderer.info.reset()
    const snap = this.jump
    this.jump = false
    this.weather(f.dt, snap)
    this.light(f)
    this.frameDepth(f)
    this.refreshMaps(f, snap)
    this.scene.updateMatrixWorld()
    this.scene.matrixWorldAutoUpdate = false
    this.shadows.update(f, this.tier)
    gather('view', f.camera)
    this.reflect(f, snap)
    this.drawScene(f)
    this.scene.matrixWorldAutoUpdate = true
    this.develop(f, snap)
  }
  /** Un cuadro sí y otro no: el piso sabe desde dónde se dibujó cada reflejo. */
  private reflect(f: Frame, snap: boolean) {
    const wet = this.wet > 0.05 && f.altitude < 160 && this.tier !== 'minima'
    if (!wet) { U.uReflectOn.value = 0; return }
    if (snap || !U.uReflectOn.value || ++this.beat % 2) {
      gather('mirror', this.mirror.aim(f.camera, this.tier))
      this.mirror.render(this.renderer, this.scene, f.camera)
    }
  }
  private beat = 0
  /** Un vuelo o un viaje carga mundo nuevo: esos cuadros no dicen si la placa alcanza. */
  private settle(f: Frame) {
    if (Math.abs(f.altitude - this.was.y) > 0.6 || Math.hypot(f.focus.x - this.was.x, f.focus.z - this.was.z) > 20) this.adaptive.hold(performance.now())
    this.was.set(f.focus.x, f.altitude, f.focus.z)
  }
  private weather(dt: number, snap: boolean) {
    const want = AIR[this.env.weather]
    const go = (v: number, to: number, rate: number) => (snap ? to : damp(v, to, rate, dt))
    this.state.cover = go(this.state.cover, want.cover, 0.3)
    this.state.storm = go(this.state.storm, want.storm, 0.35)
    L.uRain.value = go(L.uRain.value, want.rain, 0.5)
    this.wet = go(this.wet, want.rain, want.rain > this.wet ? 0.18 : 0.035)
    this.flashT += dt
    // Dos descargas seguidas, como un rayo de verdad.
    const t = this.flashT
    this.flash = t > 1.2 ? 0 : Math.exp(-t * 9) + 0.8 * Math.exp(-Math.abs(t - 0.19) * 22) * (t > 0.12 ? 1 : 0)
    U.uWet.value = this.wet
  }
  private light(f: Frame) {
    const { hours } = this.env
    const wind = U.uWind.value
    U.uTime.value = f.t
    this.state.drift.addScaledVector(wind, f.dt * 0.012)
    this.lighting.update(hours, this.flash)
    const { beam, beamDirection, skyLight, disc } = this.lighting
    this.shadows.sun.color.copy(beam)
    this.shadows.direction.copy(beamDirection)
    this.sky.discColor.value.copy(disc)
    this.sky.shared.uStorm.value = this.state.storm
    this.sky.shared.uFlash.value = this.flash
    this.scene.environmentIntensity = 1.1 + this.flash * 7
    this.fog.color.copy(U.uHaze.value)
    this.fog.density = Math.sqrt(U.uHazeDensity.value) * 0.03
    this.rain.ambient.value.copy(skyLight).multiplyScalar(0.1 * (1 + this.flash * 5))
    this.fillAround(f, beam, skyLight)
    L.uShade.value.set(this.tier === 'baja' || this.tier === 'minima' ? 0 : 1, 1 - this.state.storm * 0.35, 0.3)
    // Rebote de vereda y fachadas: con el sol bajo la cuadra entera devuelve luz cálida al lado en sombra.
    L.uFill.value.setRGB(1, 0.9, 0.76).multiplyScalar(0.95 * smoothstep(this.state.sun.y, -0.03, 0.12) * (1 - 0.5 * smoothstep(this.state.sun.y, 0.45, 0.9)) * (1 - this.state.storm * 0.6))
    gradeAt(hours, this.state.storm, this.grade)
    const high = smoothstep(f.altitude, 60, 600)
    this.grade.max *= 1 + 0.5 * high
    this.grade.power *= 1 + 0.12 * high
    this.grade.sat *= 1 + 0.12 * high
  }
  /** Colores de la cuadra imaginaria que rodea al mapa de entorno: sin ella los autos reflejan campo abierto. */
  private fillAround(f: Frame, beam: THREE.Color, sky: THREE.Color) {
    const u = this.around.u
    const lamps = this.state.night * U.uPower.value
    u.uCanyon.value = 1 - smoothstep(f.altitude, 15, 90)
    u.uFacadeSun.value.copy(beam).multiplyScalar(0.115)
    u.uFacadeSky.value.copy(sky).multiplyScalar(0.075)
    u.uGround.value.copy(beam).multiplyScalar(Math.max(0, this.lighting.beamDirection.y) * 0.035).add(this.tint.copy(sky).multiplyScalar(0.04))
    u.uFacadeSky.value.add(this.tint.setRGB(0.022, 0.023, 0.03).multiplyScalar(lamps))
    u.uGround.value.add(this.tint.setRGB(0.034, 0.028, 0.024).multiplyScalar(lamps))
  }
  private tint = new THREE.Color()
  /** Con far de 30 km el plano cercano tiene que subir con la cámara, si no la ciudad titila desde el aire. */
  private frameDepth(f: Frame) {
    const near = clamp(f.altitude * 0.045, 0.12, 60)
    if (Math.abs(f.camera.near / near - 1) > 0.02 || f.camera.far !== 40000) { f.camera.near = near; f.camera.far = 40000 }
    f.camera.updateProjectionMatrix()
    f.camera.updateMatrixWorld()
  }
  private refreshMaps(f: Frame, snap: boolean) {
    const r = this.renderer
    if (snap) { this.sky.snap(r, this.tier); this.around.snap(r) } else { this.sky.update(r, this.tier); this.around.update(r, this.tier === 'baja' || this.tier === 'minima' ? 1 : 2) }
    this.glows.update(r, f.focus, smoothstep(U.uNight.value, 0.1, 0.7) * (1 - smoothstep(f.altitude, 120, 400)))
    this.rain.update(f, this.tier, L.uRain.value)
  }
  private drawScene(f: Frame) {
    const r = this.renderer
    r.shadowMap.needsUpdate = true
    r.setRenderTarget(this.post.scene)
    r.clear()
    // Siempre prendido: cambiarlo al empezar a jugar obligaría a la placa a rearmar cada material.
    this.veil.on()
    r.render(this.scene, f.camera)
    this.veil.off()
  }
  private develop(f: Frame, snap: boolean) {
    const low = 1 - smoothstep(f.altitude, 60, 260)
    this.post.render({
      camera: f.camera, dt: f.dt, quality: this.tier, grade: this.grade, focus: this.focus, shadows: this.shadows.lights, snap,
      sunAir: (1 - smoothstep(f.altitude, 8, 80)) * 0.0016 * smoothstep(this.state.sun.y, 0, 0.05) * (1 - this.state.storm),
      // Mirado desde arriba el halo se acumula sobre la calzada y la vuelve leche.
      lampAir: low * (1 - 0.93 * smoothstep(f.altitude, 2.5, 9)) * U.uNight.value * (0.0006 + 0.0013 * L.uRain.value),
      sharp: 0.22 + (1 - this.adaptive.scale) * 0.4,
    })
  }
  async capture(): Promise<Blob> {
    if (this.last) this.render({ ...this.last, dt: 0 })
    return new Promise((done, fail) => this.renderer.domElement.toBlob((b) => (b ? done(b) : fail(new Error('No se pudo sacar la foto'))), 'image/png'))
  }
}

export function createLook(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera): Look & LookExtras {
  return new LookImpl(canvas, scene, camera)
}
