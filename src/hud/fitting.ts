import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clips, model } from '../assets'
import { shareUniforms } from '../core/uniforms'
import { accessories } from '../people/accessories'
import { Cloth } from '../people/cloth'
import { fitClip } from '../people/motion'
import { Head, Outfit } from '../people/outfit'
import { Rig, detach } from '../people/rig'
import { makeHats } from '../people/sombreros'
import { ROPA } from '../ropa'
import type { Save } from '../rules'
import { h } from './dom'
import { LANG, t } from './idioma'

const es = LANG === 'es'

function studio() {
  const { meshes, bones } = detach(clone(model('trapito')))
  for (const mesh of meshes) mesh.material = (mesh.material as THREE.Material).clone()
  const part = (name: string) => meshes.find((m) => (m.material as THREE.Material).name.includes(name))!
  const outfit = new Outfit(part('body'))
  new Head(part('head'))
  const hats = makeHats()
  const cloth = new Cloth()
  const rig = new Rig(bones)
  const body = new THREE.Group().add(...meshes, ...Object.values(hats), cloth.group)
  const gear = accessories(rig, body)
  const i = rig.id('Head')
  const rest = rig.rot[i].clone().invert()
  const mixer = new THREE.AnimationMixer(bones)
  mixer.clipAction(fitClip(rig, clips.get('idle')!)).play()
  mixer.update(0)
  rig.fk()
  bones.updateMatrixWorld(true)
  for (const hat of Object.values(hats)) {
    hat.position.copy(rig.pos[i])
    hat.quaternion.multiplyQuaternions(rig.rot[i], rest)
  }
  const hand = new THREE.Vector3(), down = new THREE.Vector3()
  rig.gripPoint('R', hand, down)
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shareUniforms(shader)
      Object.assign(shader.uniforms, { lkNight: { value: 0 }, lkWet: { value: 0 }, lkLightMap: { value: null }, lkReveal: { value: new THREE.Vector4() }, lkFill: { value: new THREE.Color(0) } })
    }
  })
  const scene = new THREE.Scene()
  const key = new THREE.DirectionalLight(0xfff1da, 2.4)
  key.position.set(-3, 4, 5)
  const rim = new THREE.DirectionalLight(0xffebc5, 3)
  rim.position.set(2, 3, -3)
  scene.add(body, key, rim, new THREE.HemisphereLight(0xf1f7ff, 0xffe2ca, 1.9))
  const camera = new THREE.OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.1, 10)
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(720, 720, false)
  const canvas = renderer.domElement
  canvas.setAttribute('role', 'img')
  const turn = (angle: number) => {
    body.rotation.y += angle
    renderer.render(scene, camera)
  }
  let x = 0
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); x = e.clientX }
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    turn((e.clientX - x) * Math.PI * 2 / canvas.clientWidth)
    x = e.clientX
  }
  canvas.addEventListener('webglcontextrestored', () => turn(0))
  const arrow = (dir: number, name: string) => h('button.redondo', { 'aria-label': name, onclick: () => turn(dir * Math.PI / 6) }, dir < 0 ? '‹' : '›')
  const left = arrow(-1, es ? 'Girar a la izquierda' : 'Rotate left')
  const right = arrow(1, es ? 'Girar a la derecha' : 'Rotate right')
  const zoom = h('button.detalle')
  const view = h('div.cuadro.probador', {}, canvas, h('div.giros', {}, left, zoom, right))
  const drop = () => { renderer.dispose(); renderer.forceContextLoss(); canvas.width = canvas.height = 0 }
  const show = (save: Save, id: string, name: string) => {
    const garment = ROPA.find((r) => r.id === id)
    const p = { ...save.puesta }
    if (garment) p[garment.zona] = garment.id
    if (id === 'llantas') delete p.pies
    const shoes = Math.min(4, save.self.llantas + Number(id === 'llantas'))
    const rag = Math.min(4, save.self.trapo + Number(id === 'trapo'))
    outfit.wear(p, shoes)
    gear.pouch.visible = rag >= 1 && p.torso !== 'saco' && p.torso !== 'luces'
    gear.chain.visible = rag >= 3 || p.torso === 'luces'
    gear.update()
    hats.crest.visible = rag >= 2 && !p.cabeza
    hats.frames.visible = p.cara === 'anteojos' && shoes >= 2
    hats.boina.visible = p.cabeza === 'boina'
    hats.gorra.visible = p.cabeza === 'gorra'
    hats.navidad.visible = p.cabeza === 'navidad'
    hats.pelo.visible = !p.cabeza
    hats.anteojos.visible = p.cara === 'anteojos'
    cloth.setLevel(rag)
    cloth.reset()
    const wind = new THREE.Vector2(-3, 1)
    for (let j = 0; j < 8; j++) cloth.update(0.05, j * 0.05, hand, down, 0, [], 0, wind)
    cloth.draw(new THREE.Vector3(), 0)
    canvas.setAttribute('aria-label', `${es ? 'Probador' : 'Fitting room'} · ${t(name)}`)
    body.rotation.y = 0.32
    const zone = garment?.zona ?? (id === 'llantas' ? 'pies' : 'piernas')
    const [height, scale] = { cabeza: [1.62, 2.8], cara: [1.62, 2.8], torso: [1.22, 1.8], piernas: [0.55, 1.55], pies: [0.26, 2.7] }[zone]
    const frame = (detail: boolean) => {
      camera.position.set(0, detail ? height : 0.9, 4)
      camera.zoom = detail ? scale : 1
      camera.updateProjectionMatrix()
      zoom.textContent = detail ? (es ? 'Cuerpo entero' : 'Full outfit') : (es ? 'Ver detalle' : 'Closer look')
      zoom.onclick = () => frame(!detail)
      view.classList.toggle('cerca', detail)
      turn(0)
    }
    frame(false)
    return view
  }
  return { show, drop }
}

let dress: ReturnType<typeof studio> | undefined
/** The second 3D engine lives only while the phone is open. */
const away = new MutationObserver(() => {
  if (document.querySelector('.celu')) return
  away.disconnect()
  dress?.drop()
  dress = undefined
})
export function fitting(save: Save, id: string, name: string) {
  try {
    away.observe(document.body, { childList: true, subtree: true })
    return (dress ??= studio()).show(save, id, name)
  }
  catch (e) { console.warn('Probador 3D', e); return null }
}
