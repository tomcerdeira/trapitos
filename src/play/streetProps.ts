import * as THREE from 'three'
import { Soup } from '../cars/soup'

export const ink = '#172133', red = '#cf2039', cream = '#fff1d2', gold = '#ffbd25', sky = '#64bdeb'
const wood = '#87452a'

export function prop(parent: THREE.Object3D, x: number, y: number, z: number, paint: (p: Parts) => void) {
  const soup = new Soup()
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, tilt = 0) =>
    soup.add(g.rotateZ(tilt).translate(x, y, z), { color })
  paint({
    box: (c, x, y, z, w, h, d, tilt) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z, tilt),
    rod: (c, x, y, z, r, h, top = r, tilt) => add(new THREE.CylinderGeometry(top, r, h, 12), c, x, y, z, tilt),
    ball: (c, x, y, z, r) => add(new THREE.SphereGeometry(r, 10, 6), c, x, y, z),
  })
  const g = soup.build()
  g.setAttribute('color', g.getAttribute('aCol'))
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }))
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

interface Parts {
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, tilt?: number): void
  rod(c: string, x: number, y: number, z: number, bottom: number, h: number, top?: number, tilt?: number): void
  ball(c: string, x: number, y: number, z: number, r: number): void
}

export function hat(parent: THREE.Object3D, color: string) {
  return prop(parent, 0, 1.73, 0, ({ rod }) => {
    rod(color, 0, 0, 0, 0.25, 0.024)
    rod(color, 0, 0.07, 0, 0.145, 0.14, 0.12)
    rod(ink, 0, 0.037, 0, 0.145, 0.04)
  })
}

export function bag(parent: THREE.Object3D, color: string) {
  return prop(parent, 0, 0, 0, ({ box }) => {
    box(color, 0, -0.2, 0, 0.13, 0.22, 0.34)
    for (const s of [-1, 1]) box(color, 0, -0.05, s * 0.09, 0.024, 0.14, 0.02)
    box(color, 0, 0, 0, 0.024, 0.024, 0.2)
    box(gold, 0, -0.17, 0, 0.14, 0.035, 0.05)
  })
}

export function stall(parent: THREE.Object3D, x: number, goods: 'food' | 'antiques' | 'fans' | 'cafe') {
  return prop(parent, x, 0, 0.46, ({ box, rod, ball }) => {
    box(wood, 0, 0.78, 0, 1.55, 0.09, 0.6)
    for (const s of [-1, 1]) box(wood, s * 0.63, 0.38, 0, 0.09, 0.76, 0.48)
    box(goods === 'fans' ? red : '#167372', 0, 0.6, 0.31, 1.56, 0.43, 0.025)
    if (goods === 'antiques') {
      box(wood, -0.29, 0.94, 0, 0.51, 0.23, 0.38)
      rod(gold, -0.29, 1.26, 0, 0.036, 0.5, 0.26, 0.54)
      rod(ink, -0.42, 1.48, 0, 0.225, 0.012, 0.225, 0.54)
      for (let i = 0; i < 3; i++) {
        const x = 0.16 + i * 0.21
        rod('#2693b4', x, 0.97, 0, 0.085, 0.29, 0.068)
        rod(cream, x, 1.15, 0, 0.037, 0.08)
        box(ink, x + 0.04, 1.19, 0, 0.14, 0.03, 0.035)
      }
    } else if (goods === 'food') {
      box(ink, 0, 0.89, 0, 1.31, 0.12, 0.48)
      for (let i = -3; i <= 3; i++) {
        box('#ecaa58', i * 0.18, 0.99, 0, 0.14, 0.085, 0.29)
        box('#a34024', i * 0.18, 1.03, 0, 0.075, 0.045, 0.34)
      }
    } else if (goods === 'fans') {
      for (let i = -2; i <= 2; i++) {
        ball(red, i * 0.29, 0.87, 0, 0.125)
        rod(cream, i * 0.29, 0.89, 0, 0.13, 0.05)
        box(red, i * 0.29, 0.85, 0.12, 0.22, 0.02, 0.18)
      }
    } else {
      rod('#247461', 0, 1.56, -0.2, 0.027, 1.52)
      rod('#218469', 0, 2.26, -0.2, 1.04, 0.36, 0.08)
      for (const s of [-1, 1]) {
        rod(cream, s * 0.4, 0.91, 0, 0.06, 0.17, 0.078)
        rod(ink, s * 0.4, 1, 0, 0.08, 0.02)
      }
    }
  })
}

export function trophy(parent: THREE.Object3D) {
  return prop(parent, 0, 0, 0, ({ rod, ball }) => {
    rod(ink, 0, 0, 0, 0.135, 0.09)
    rod(gold, 0, 0.15, 0, 0.08, 0.23, 0.034)
    rod(gold, 0, 0.33, 0, 0.056, 0.21, 0.2)
    for (const s of [-1, 1]) {
      rod(gold, s * 0.21, 0.35, 0, 0.024, 0.25, 0.024, -s * 0.63)
      ball(gold, s * 0.28, 0.45, 0, 0.045)
    }
  })
}

export function terrace(parent: THREE.Object3D, x: number) {
  return prop(parent, x, 0, -0.42, ({ rod, ball }) => {
    rod(ink, 0, 0.045, 0, 0.31, 0.09, 0.17)
    rod(ink, 0, 0.55, 0, 0.044, 1.04)
    rod(wood, 0, 1.02, 0, 0.55, 0.075)
    rod(cream, 0, 1.07, 0, 0.56, 0.03)
    rod(wood, 0, 1.61, -0.23, 0.024, 1.18)
    rod('#13757b', 0, 2.29, -0.23, 1.06, 0.4, 0.055)
    rod(cream, 0, 2.09, -0.23, 1.06, 0.085)
    ball(gold, 0, 2.5, -0.23, 0.067)
    for (const s of [-1, 1]) {
      rod('#ded9c4', s * 0.27, 1.1, 0.09, 0.155, 0.025)
      rod(sky, s * 0.21, 1.18, -0.15, 0.046, 0.18, 0.061)
    }
  })
}
