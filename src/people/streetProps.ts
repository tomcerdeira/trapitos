import * as THREE from 'three'
import { Soup } from '../cars/soup'
import { attachment } from './cartera'
import type { Playing } from './batch'
import { makeMate } from './props'

export type Carry = 'paraguas' | 'bolsa' | 'mate' | 'pucho' | 'camara' | 'bandera' | 'carrito' | 'policia' | 'corbata'
const black = '#202028', steel = '#b9b9b3', paper = '#ede7ce'

function shape(item: Carry) {
  const soup = new Soup()
  const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => soup.add(g, { color })
  function box(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
  }
  function rod(color: string, x: number, y: number, z: number, r: number, h: number) {
    add(new THREE.CylinderGeometry(r, r, h, 8).translate(x, y, z), color)
  }
  switch (item) {
    case 'paraguas':
      rod(steel, 0, 0.39, 0, 0.009, 0.9)
      for (let i = 0; i < 8; i++) add(new THREE.SphereGeometry(0.61, 3, 4, i * Math.PI / 4, Math.PI / 4, 0, 1.43).scale(1, 0.38, 1).translate(0, 0.58, 0), i % 2 ? '#2e4666' : '#223655')
      rod(black, 0, 0.83, 0, 0.019, 0.06)
      break
    case 'bandera':
      rod('#936744', 0, 0.36, 0, 0.012, 1.04)
      for (let i = 0; i < 3; i++) box(i === 1 ? paper : '#69b4e0', -0.3, 0.54 + i * 0.13, 0, 0.6, 0.13, 0.008)
      add(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 12).rotateX(Math.PI / 2).translate(-0.3, 0.67, 0), '#e9b548')
      break
    case 'bolsa':
      box('#b78b58', 0, -0.24, 0, 0.16, 0.31, 0.32)
      box('#934423', 0, -0.32, 0, 0.162, 0.07, 0.322)
      for (const x of [-0.05, 0.05]) add(new THREE.TorusGeometry(0.085, 0.006, 4, 10).rotateY(Math.PI / 2).translate(x, -0.08, 0), '#795a40')
      break
    case 'mate':
      for (const part of makeMate().children) if (part instanceof THREE.Mesh) {
        part.updateMatrix()
        add(part.geometry.applyMatrix4(part.matrix).rotateY(Math.PI), part.material.color)
      }
      break
    case 'pucho':
      add(new THREE.CylinderGeometry(0.005, 0.005, 0.086, 6).rotateX(Math.PI / 2).translate(0, 0.032, 0.032), paper)
      box('#ff5916', 0, 0.032, 0.075, 0.01, 0.01, 0.01)
      break
    case 'camara':
      box(black, 0.047, 0.014, 0, 0.145, 0.089, 0.059)
      box(steel, 0.047, 0.055, 0, 0.146, 0.016, 0.061)
      add(new THREE.CylinderGeometry(0.039, 0.034, 0.077, 14).rotateX(Math.PI / 2).translate(0.054, 0.012, 0.06), black)
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 12).rotateX(Math.PI / 2).translate(0.054, 0.012, 0.099), '#315b78')
      break
    case 'carrito':
      box('#ad4232', 0, 0.49, 0.62, 0.46, 0.44, 0.36)
      box('#692923', 0, 0.72, 0.62, 0.49, 0.06, 0.39)
      box(black, 0, 0.994, 0.34, 0.49, 0.034, 0.034)
      for (const x of [-0.21, 0.21]) {
        add(new THREE.CylinderGeometry(0.105, 0.105, 0.054, 12).rotateZ(Math.PI / 2).translate(x, 0.108, 0.57), black)
        add(new THREE.CylinderGeometry(0.014, 0.014, 0.92, 6).rotateX(-0.25).translate(x, 0.55, 0.46), steel)
      }
      break
    case 'corbata':
      for (const side of [-1, 1]) {
        add(new THREE.BoxGeometry(0.055, 0.16, 0.018).rotateZ(-side * 0.47).translate(side * 0.035, 0.202, 0.131), paper)
        add(new THREE.BoxGeometry(0.048, 0.27, 0.02).rotateZ(-side * 0.35).translate(side * 0.078, 0.157, 0.132), '#293449')
      }
      add(new THREE.CylinderGeometry(0.016, 0.037, 0.29, 4).translate(0, 0.094, 0.15), '#8f2833')
      box('#79202c', 0, 0.25, 0.15, 0.042, 0.045, 0.025)
      break
    case 'policia':
      add(new THREE.CylinderGeometry(0.197, 0.197, 0.063, 20).scale(1, 1, 0.78).translate(0, -0.14, 0), black)
      box(steel, 0, -0.14, 0.153, 0.079, 0.05, 0.015)
      box(black, 0.19, -0.16, 0, 0.09, 0.15, 0.11)
      box(black, -0.115, 0.18, 0.131, 0.069, 0.12, 0.048)
      rod(black, -0.14, 0.28, 0.13, 0.006, 0.1)
      box('#59ab7c', -0.115, 0.205, 0.158, 0.04, 0.02, 0.008)
  }
  const geometry = soup.build()
  return geometry.setAttribute('color', geometry.getAttribute('aCol'))
}

export class StreetProps {
  readonly root = new THREE.Group()
  private batches = new Map<Carry, THREE.InstancedMesh>()
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })
  private m = new THREE.Matrix4()
  private hand = new THREE.Vector3()

  begin(origin: THREE.Vector3) {
    this.root.position.copy(origin)
    for (const b of this.batches.values()) b.count = 0
  }

  add(item: Carry, person: THREE.Matrix4, p: Playing) {
    let b = this.batches.get(item)
    if (!b) {
      b = new THREE.InstancedMesh(shape(item), this.material, 24)
      b.frustumCulled = false
      b.count = 0
      this.batches.set(item, b)
      this.root.add(b)
    }
    if (b.count >= b.instanceMatrix.count) return
    this.m.copy(person)
    if (item === 'policia' || item === 'corbata') this.m.multiply(attachment(p, 'chest'))
    else if (item !== 'carrito') {
      if (!p.track.hands.length || p.mix > 0.5) return
      this.m.setPosition(this.hand.setFromMatrixPosition(attachment(p, 'hands')).applyMatrix4(person))
    }
    b.setMatrixAt(b.count++, this.m)
  }

  flush() {
    for (const b of this.batches.values()) {
      b.visible = b.count > 0
      if (b.visible) b.instanceMatrix.needsUpdate = true
    }
  }
}
