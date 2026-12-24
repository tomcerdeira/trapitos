import * as THREE from 'three'
import { shareUniforms } from '../core/uniforms'
import { makeBilletes } from '../people/props'
import { makeBotin } from '../people/botin'
import type { BotinId } from '../ventas'
import { Soup } from './soup'

export function driverMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute float aJoint;
attribute vec4 aPose;
attribute vec3 aTint;
attribute vec4 aMat;
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb *= mix(vec3(1.0), aTint, aMat.x);`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
bool head = position.y > -0.154;
bool arm = aJoint > 1.5;
float raise = max(0.0, aPose.z - 0.12) * 0.9;
if (aJoint == 1.0) objectNormal.xy = turn(raise) * objectNormal.xy;
if (head) { objectNormal.yz = turn(aPose.y) * objectNormal.yz; objectNormal.zx = turn(aPose.x) * objectNormal.zx; }
if (arm) { objectNormal.yz = turn(-aPose.w) * objectNormal.yz; objectNormal.zx = turn(aPose.z) * objectNormal.zx; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (head) {
  transformed.yz = turn(aPose.y) * transformed.yz;
  transformed.zx = turn(aPose.x) * transformed.zx;
}
vec2 shoulder = vec2(0.18, -0.272);
if (aJoint == 1.0) transformed.xy = shoulder + turn(raise) * (transformed.xy - shoulder);
if (arm) {
  vec3 elbow = vec3(0.236, -0.456, 0.127);
  transformed -= elbow;
  transformed.yz = turn(-aPose.w) * transformed.yz;
  transformed.zx = turn(aPose.z) * transformed.zx;
  elbow.xy = shoulder + turn(raise) * (elbow.xy - shoulder);
  transformed += elbow;
}`)
  }
  mat.customProgramCacheKey = () => 'conductor'
  return mat
}

export function doorGeometry() {
  const s = new Soup()
  const panel = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, paint = 0) =>
    s.add(new THREE.BoxGeometry(w, h, d), { color, paint }, new THREE.Matrix4().setPosition(x, y, z))
  panel(0, 0.28, -0.5, 0.058, 0.56, 1, '#ffffff', 1)
  panel(-0.039, 0.31, -0.5, 0.024, 0.47, 0.95, '#292931')
  panel(-0.072, 0.34, -0.49, 0.07, 0.06, 0.54, '#16181c')
  panel(0.036, 0.47, -0.82, 0.036, 0.036, 0.15, '#bcbaba')
  for (const z of [-0.025, -0.975]) panel(0, 0.78, z, 0.03, 0.44, 0.05, '#1a1a1c')
  panel(0, 0.98, -0.5, 0.04, 0.04, 1, '#ffffff', 1)
  return s.build()
}

function prop(group: THREE.Group) {
  group.scale.setScalar(1)
  group.updateMatrixWorld()
  const soup = new Soup()
  group.traverse(o => {
    if (o instanceof THREE.Mesh) soup.add(o.geometry, { color: o.material.color }, o.matrixWorld)
  })
  return soup
}

export function bills() {
  const g = prop(makeBilletes()).build()
  g.setAttribute('color', g.attributes.aCol)
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }))
  mesh.matrixAutoUpdate = false
  return mesh
}

export function lootGeometry(id: BotinId) {
  const g = prop(makeBotin(id)).coarse(0.018, false).build()
  g.setAttribute('color', g.attributes.aCol)
  g.center()
  g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new THREE.Vector3())
  const k = Math.min(1.35, 0.34 / Math.max(size.x, size.y, size.z))
  return g.scale(k, k, k)
}
