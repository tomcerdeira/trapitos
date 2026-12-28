import * as THREE from 'three'
import { seeded } from '../../rules'
import type { Block, City } from '../city'
import { Kit, type Pintura, V, pintura } from '../hitos/kit'
import { material } from '../hitos/materiales'
import { HIERRO } from '../hitos/paleta'
import { cortes, ejeLargo, materialCampo } from './campo'
import { contorno, limite, playas } from './lugares'

const BALASTO = pintura('#7d7263', 1, 0.85)
const CAMA = pintura('#d8cfc4', 1)
const RIEL = pintura('#9b8f86', 0.35, 0.85)
const COCHE = pintura('#e9ecec', 0.4, 0.1)
const CELESTE = pintura('#1f8fc6', 0.45)
const TECHO = pintura('#8d9294', 0.7)
const VENTANA = pintura('#11171b', 0.1, 0.1, '#ffe3b0', 0.9)
const ENTREVIA = 5.2
const COCHE_L = 25.4
const MAX_VIAS = 30

export function coche(k: Kit, franja: Pintura = CELESTE, chapa: Pintura = COCHE): Kit {
  k.tramo('liso', -1.42, 1.42, 1.1, 3.5, -12.3, 12.3, chapa, 'XxZz').prisma('liso', [[-1.42, 12.3], [1.42, 12.3], [1.42, -12.3], [-1.42, -12.3]], 0.75, 1.1, HIERRO, null)
  k.tramo('liso', -1.25, 1.25, 3.5, 3.82, -12.3, 12.3, TECHO)
  for (const z of [-7, 0, 7]) k.caja('liso', 0, 3.98, z, 1.7, 0.34, 3, TECHO)
  k.tramo('liso', -1.45, 1.45, 1.1, 1.62, -12.32, 12.32, franja, 'XxZz').tramo('liso', -1.44, 1.44, 2.05, 2.95, -11.6, 11.6, VENTANA, 'Xx')
  for (const s of [-1, 1]) for (const z of [-7.6, 0, 7.6]) k.caja('liso', s * 1.45, 2.15, z, 0.05, 2.05, 1.5, franja, s > 0 ? 'X' : 'x')
  for (const z of [-8.5, 8.5]) k.caja('liso', 0, 0.55, z, 2.2, 0.75, 3.4, HIERRO)
  k.tramo('liso', -1, 1, 2.1, 3.1, -12.36, 12.36, VENTANA, 'Zz')
  return k
}

export interface Via { x: number; z: number; a: number; b: number }

export function trazar(city: City, b: Block): { giro: number; vias: Via[] } {
  const pts = contorno(b)
  const fin = limite(city, b)
  const e = fin?.eje ?? ejeLargo(pts)
  const [nx, nz] = [-e.uz, e.ux]
  const vias: Via[] = []
  for (let i = 0; i < 90 && vias.length < MAX_VIAS * 3; i++) {
    const o = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ENTREVIA
    const [x, z] = [e.x + nx * o, e.z + nz * o]
    for (const [a, b] of cortes(pts, x, z, e.ux, e.uz)) {
      let [desde, hasta] = [a + 9, b - 9]
      if (fin) {
        const sube = e.ux * fin.nx + e.uz * fin.nz
        const corte = (fin.d - x * fin.nx - z * fin.nz) / sube
        if (sube > 0) desde = Math.max(desde, corte)
        else hasta = Math.min(hasta, corte)
      }
      if (hasta - desde > 72) vias.push({ x, z, a: desde, b: hasta })
    }
  }
  return { giro: Math.atan2(e.ux, e.uz), vias: vias.slice(0, fin ? MAX_VIAS * 2 : MAX_VIAS) }
}

function materialCama(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 32
  const g = c.getContext('2d')!
  const rng = seeded(65)
  g.fillStyle = '#8f8374'; g.fillRect(0, 0, 128, 32)
  for (let i = 0; i < 900; i++) { const t = 90 + rng() * 90; g.fillStyle = `rgb(${t + 8},${t},${t - 14})`; g.fillRect(rng() * 128, rng() * 32, 2, 2) }
  g.fillStyle = '#54443a'; g.fillRect(12, 9, 104, 13)
  g.fillStyle = '#3f332b'; g.fillRect(12, 20, 104, 3)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 3, 1 / 0.65)
  t.offset.x = 0.5
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetUnits: -10 })
}

function tender(k: Kit, cama: Kit, v: Via, giro: number) {
  cama.en(v.x, 0, v.z, giro, () => cama.tramo('liso', -1.5, 1.5, 0.19, 0.24, v.a, v.b, CAMA, 'Y'))
  k.en(v.x, 0, v.z, giro, () => {
    for (const s of [-1, 1]) k.tramo('liso', s * 0.84 - 0.04, s * 0.84 + 0.04, 0.24, 0.4, v.a, v.b, RIEL, 'XxY')
  })
}

function catenaria(k: Kit, v: Via, giro: number) {
  k.en(v.x, 0, v.z, giro, () => { for (let z = v.a + 20; z < v.b; z += 60) { k.barra('liso', V(2.4, 0.2, z), V(2.4, 7.4, z), 0.22, HIERRO).barra('liso', V(2.4, 6.9, z), V(-0.3, 6.6, z), 0.09, HIERRO) } })
}

export function crearPlayas(city: City): { objetos: THREE.Object3D[]; detalle: THREE.Mesh[] } {
  const rng = seeded(1857)
  const [piso, cama] = [new Kit(), new Kit()]
  const formacion = coche(new Kit()).geometria('liso')
  const detalle: THREE.Mesh[] = []
  const giroM = (g: number) => new THREE.Matrix4().makeRotationY(g)
  for (const b of playas(city)) {
    const k = new Kit()
    const coches: THREE.Matrix4[] = []
    const pts = contorno(b)
    piso.piso('liso', pts, 0.17, BALASTO)
    const { giro, vias } = trazar(city, b)
    const en = (v: Via, t: number, y: number) => giroM(giro).setPosition(v.x + Math.sin(giro) * t, y, v.z + Math.cos(giro) * t)
    vias.forEach((v, i) => {
      tender(k, cama, v, giro)
      if (i % 3 === 0) catenaria(k, v, giro)
      if (i < 2 || i >= MAX_VIAS || rng() < 0.6) return
      const n = Math.min(8, Math.floor((v.b - v.a - 20) / COCHE_L))
      const t0 = v.a + 12 + COCHE_L / 2 + rng() * Math.max(0, v.b - v.a - 20 - n * COCHE_L)
      for (let j = 0; j < n; j++) coches.push(en(v, t0 + j * COCHE_L, 0.36))
    })
    const rieles = k.objeto('liso')
    rieles.castShadow = false
    const trenes = new THREE.InstancedMesh(formacion, material('liso'), coches.length)
    coches.forEach((m, i) => trenes.setMatrixAt(i, m))
    trenes.castShadow = trenes.receiveShadow = true
    detalle.push(rieles, trenes)
  }
  const suelo = new THREE.Mesh(piso.geometria('liso'), materialCampo())
  const durmientes = new THREE.Mesh(cama.geometria('liso'), materialCama())
  suelo.receiveShadow = durmientes.receiveShadow = true
  return { objetos: [suelo, durmientes, ...detalle], detalle }
}
