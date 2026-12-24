import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Rig } from './rig'

function mount(rig: Rig, bone: string, group: THREE.Group) {
  const id = rig.id(bone)
  const bind = rig.rot[id].clone().invert()
  return () => {
    if (!group.visible) return
    group.position.copy(rig.pos[id])
    group.quaternion.multiplyQuaternions(rig.rot[id], bind)
  }
}

export function accessories(rig: Rig, body: THREE.Group) {
  const nylon = new THREE.MeshStandardMaterial({ color: '#242930', roughness: 0.87 })
  const trim = new THREE.MeshStandardMaterial({ color: '#bf3420', roughness: 0.68 })
  const gold = new THREE.MeshStandardMaterial({ color: '#fac261', roughness: 0.23, metalness: 0.68 })
  const pouch = new THREE.Group().add(
    new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.048, 24, 1, true).scale(0.21, 1, 0.184), nylon),
    new THREE.Mesh(new RoundedBoxGeometry(0.255, 0.134, 0.096, 2, 0.043).translate(0.032, -0.012, 0.177), nylon),
    new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.074, 0.048, 2, 0.022).translate(0.032, -0.028, 0.218), trim),
    new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.007, 0.008).translate(0.032, -0.012, 0.243), nylon),
    new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.032, 0.006).translate(0.102, -0.024, 0.25), gold),
  )
  const path = new THREE.CatmullRomCurve3([
    [-0.068, 0.184, 0.014], [-0.091, 0.116, 0.121], [-0.06, 0.036, 0.167], [0, -0.027, 0.19],
    [0.06, 0.036, 0.167], [0.091, 0.116, 0.121], [0.068, 0.184, 0.014], [0, 0.17, -0.073],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true)
  const chain = new THREE.Group().add(
    new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.005, 6, true), gold),
    new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.005, 16).rotateX(Math.PI / 2).translate(0, -0.048, 0.193), gold),
  )
  body.add(pouch, chain)
  const belt = mount(rig, 'Spine', pouch)
  const necklace = mount(rig, 'Spine2', chain)
  return { pouch, chain, update() { belt(); necklace() } }
}
