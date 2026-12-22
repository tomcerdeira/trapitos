import * as THREE from 'three'
import type { City } from '../city'
import { ORILLAS } from './costa'
import { contorno, diques } from './lugares'

// El piso de las calles es un plano que pasa por encima del agua. Lo que está hundido se dibuja
// primero y una tapa invisible guarda esa profundidad: el piso ya no puede pisar el agua.
export const HUNDIDO = -3
const TAPA = -2
/** Solo hace falta cerca de la ciudad: más allá, el corte lejano de la cámara dejaría ver una raya. */
const LADO = 14_000
const recortar = (v: number) => Math.min(LADO, Math.max(-LADO, v))

/** Costa completa de noroeste a sudeste: ribera lejana, ciudad con Riachuelo, orilla sur y ribera del sur. */
const COSTA = [4, 2, 3, 5]

function mar(): THREE.BufferGeometry {
  const xz = COSTA.flatMap((i) => ORILLAS[i].slice(1))
  const p = Array.from({ length: xz.length / 2 }, (_, i) => new THREE.Vector2(recortar(xz[i * 2]), recortar(xz[i * 2 + 1])))
  return new THREE.ShapeGeometry(new THREE.Shape([...p, new THREE.Vector2(LADO, -LADO), new THREE.Vector2(-LADO, -LADO)]))
}

/** Tapas de solo profundidad sobre el río y los diques. */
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
