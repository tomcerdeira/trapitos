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
attribute vec4 aPay;
attribute vec3 aTint;
attribute vec4 aMat;
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
mat3 basis(vec3 axis) {
  vec3 y = normalize(axis), z = normalize(cross(vec3(1., 0., 0.), y));
  return mat3(cross(y, z), y, z);
}
mat3 segment(vec3 from, vec3 to) {
  mat3 frame = basis(to);
  frame[1] *= length(to) / length(from);
  return frame * transpose(basis(from));
}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb *= mix(vec3(1.0), aTint, aMat.x);`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
bool head = position.y > -0.154;
mat3 rot = mat3(1.);
vec3 pivot = vec3(0.), dest = vec3(0.);
if (head) {
  objectNormal.yz = turn(aPose.y) * objectNormal.yz;
  objectNormal.zx = turn(aPose.x) * objectNormal.zx;
} else if (aJoint != 0.) {
  float side = sign(aJoint);
  vec3 shoulder = vec3(side * .18, -.272, -.01);
  vec3 elbow = vec3(side * .236, -.456, .127);
  vec3 grip = vec3(side * .16, -.338, .429);
  vec3 wrist = vec3(turn(aPose.z * 1.45) * vec2(grip.x, 0.), 0.);
  wrist.yz = turn(-.42) * wrist.yz + grip.yz;
  if (side > 0. && aPay.w > 0.) wrist = aPay.xyz;
  float panic = max(aPose.w, 0.), exitPose = max(-aPose.w, 0.);
  wrist = mix(wrist, vec3(side * .091, .085, .022), panic);
  wrist = mix(wrist, vec3(side * .22, -.78, .08), exitPose);
  vec3 bend = mix(elbow, vec3(side * .34, -.19, .17), panic);
  bend = mix(bend, vec3(side * .23, -.51, -.025), exitPose);
  if (side > 0.) bend = mix(bend, vec3(.43, -.14, .11), aPay.w);
  if (abs(aJoint) == 1.) {
    pivot = dest = shoulder;
    rot = segment(elbow - shoulder, bend - shoulder);
  } else if (abs(aJoint) == 2.) {
    pivot = elbow;
    dest = bend;
    rot = segment(grip - elbow, wrist - bend);
  } else {
    pivot = grip;
    dest = wrist;
    rot[0].xy = turn(aPose.z * 1.45) * rot[0].xy;
    rot[1].xy = turn(aPose.z * 1.45) * rot[1].xy;
  }
  objectNormal = rot * objectNormal;
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (head) {
  transformed.yz = turn(aPose.y) * transformed.yz;
  transformed.zx = turn(aPose.x) * transformed.zx;
} else if (aJoint != 0.) transformed = dest + rot * (position - pivot);`)
  }
  mat.customProgramCacheKey = () => 'conductor'
  return mat
}

export function shin(color: string) {
  const s = new Soup()
  s.add(new THREE.CapsuleGeometry(0.078, 0.315, 2, 7).translate(0, 0.033, 0), { color })
  s.add(new THREE.SphereGeometry(1, 8, 5).scale(0.084, 0.065, 0.138).translate(0, -0.23, 0.046), { color: '#16181b' })
  const g = s.build()
  return g.setAttribute('color', g.attributes.aCol)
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
