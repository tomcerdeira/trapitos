import * as THREE from 'three'

export const LIFT = 0.03
export const roadPaint = (opacity: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
