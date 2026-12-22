import * as THREE from 'three'
import type { City } from '../city'
import { ORILLAS } from './costa'
import { contorno, diques } from './lugares'

// The street floor is a plane that passes over the water. What is sunken is drawn
// first and an invisible lid keeps that depth: the floor can no longer cover the water.
export const HUNDIDO = -3
const TAPA = -2
/** Only needed near the city: farther out, the camera's far clip would show a line. */
const LADO = 14_000
const recortar = (v: number) => Math.min(LADO, Math.max(-LADO, v))

/** Full coast from northwest to southeast: far riverbank, city with Riachuelo, south shore and southern riverbank. */
const COSTA = [4, 2, 3, 5]

function mar(): THREE.BufferGeometry {
  const xz = COSTA.flatMap((i) => ORILLAS[i].slice(1))
  const p = Array.from({ length: xz.length / 2 }, (_, i) => new THREE.Vector2(recortar(xz[i * 2]), recortar(xz[i * 2 + 1])))
  return new THREE.ShapeGeometry(new THREE.Shape([...p, new THREE.Vector2(LADO, -LADO), new THREE.Vector2(-LADO, -LADO)]))
}

/** Depth-only lids over the river and the docks. */
export function crearTapas(city: City): THREE.Object3D {
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
  const g = new THREE.Group()
  g.name = 'tapas'
  const poner = (geo: THREE.BufferGeometry, y: number) => {
    const o = new THREE.Mesh(geo.rotateX(Math.PI / 2), m)
    o.position.y = y
    o.renderOrder = TAPA
    g.add(o)
  }
  poner(mar(), 0)
  for (const b of diques(city)) poner(new THREE.ShapeGeometry(new THREE.Shape(contorno(b).map(([x, z]) => new THREE.Vector2(x, z)))), 0.17)
  return g
}

export const hundir = <T extends THREE.Object3D>(o: T): T => { o.traverse((q) => { q.renderOrder = HUNDIDO }); return o }
