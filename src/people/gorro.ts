import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const RINGS = 26
const SIDES = 22
const FLUFF = 0.005

function fluffy(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const m = mergeVertices(g, 1e-5)
  m.computeVertexNormals()
  const [p, n] = [m.attributes.position, m.attributes.normal]
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const puff = FLUFF * (Math.sin(x * 150 + z * 70) * Math.sin(y * 160 + x * 40) + Math.sin(z * 170 - y * 90) * 0.6)
    p.setXYZ(i, x + n.getX(i) * puff, y + n.getY(i) * puff, z + n.getZ(i) * puff)
  }
  m.computeVertexNormals()
  return m
}

function cone(): THREE.BufferGeometry {
  const spine = new THREE.CatmullRomCurve3([[0, 0.138, 0.012], [0, 0.2, 0.01], [0.03, 0.262, -0.01], [0.088, 0.28, -0.03], [0.142, 0.246, -0.04], [0.168, 0.186, -0.038]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const g = new THREE.TubeGeometry(spine, RINGS, 1, SIDES)
  const p = g.attributes.position
  const [at, v] = [new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i <= RINGS; i++) {
    spine.getPointAt(i / RINGS, at)
    const r = 0.1 * (1 - i / RINGS) ** 0.75 + 0.014
    for (let j = 0; j <= SIDES; j++) {
      const k = i * (SIDES + 1) + j
      v.fromBufferAttribute(p, k).sub(at).multiplyScalar(r)
      p.setXYZ(k, at.x + v.x, at.y + v.y, at.z + v.z * 1.1)
    }
  }
  g.computeVertexNormals()
  return g
}

/** Santa hat, in head space like the other hats. */
export function makeGorro(): THREE.Object3D[] {
  const felt = new THREE.MeshStandardMaterial({ color: '#b80f1e', roughness: 0.92, side: THREE.DoubleSide })
  const wool = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 1 })
  const brim = fluffy(new THREE.TorusGeometry(1, 0.23, 18, 140).rotateX(Math.PI / 2 + 0.09).scale(0.108, 0.125, 0.122)).translate(0, 0.148, 0.012)
  const pompom = fluffy(new THREE.SphereGeometry(0.037, 32, 24)).translate(0.174, 0.164, -0.037)
  return [new THREE.Mesh(cone(), felt), new THREE.Mesh(brim, wool), new THREE.Mesh(pompom, wool)].map((o) => { o.castShadow = true; return o })
}
