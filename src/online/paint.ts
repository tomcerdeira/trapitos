import * as THREE from 'three'

export const LIFT = 0.03
export const roadPaint = (opacity: number, color = '#ffffff') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

/** A flat arrow head that points to +z. */
export const chevron = (size: number) => {
  const shape = new THREE.Shape([[0, -0.5], [0.6, 0.1], [0.6, 0.5], [0, -0.1], [-0.6, 0.5], [-0.6, 0.1]].map(([x, y]) => new THREE.Vector2(x * size, y * size)))
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)
}
