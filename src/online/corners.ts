import * as THREE from 'three'
import type { City, Edge } from '../city/city'
import { TEAM_COLORS } from '../hud/teams'
import type { Sound } from '../sound/sound'
import { type dropModels, moveFence, pop } from './drops'
import { LIFT, roadPaint } from './paint'
import type { Goals } from './match'
import type { CornersState, Team } from './socket'

const LINE = 0.18
const NEUTRAL = '#f6eedd'
const GOLD = '#ffc944'

function paintDouble() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  g.font = '900 170px Archivo, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = GOLD
  g.fillText('x2', 128, 138)
  const material = roadPaint(1)
  material.map = new THREE.CanvasTexture(canvas)
  material.map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), material)
  sign.position.y = 0.02
  sign.visible = false
  return sign
}

function paintCorner(length: number, width: number) {
  const frame = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * width / 2, y * length / 2)))
  frame.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x * (width / 2 - LINE), y * (length / 2 - LINE)))))
  const flat = new THREE.PlaneGeometry(width - LINE * 2, length - LINE * 2)
  const line = new THREE.Mesh(new THREE.ShapeGeometry(frame), roadPaint(0.85))
  const floor = new THREE.Mesh(flat, roadPaint(0.3)), taken = new THREE.Mesh(flat, roadPaint(0.55))
  taken.position.z = 0.005
  const root = new THREE.Group()
  root.add(new THREE.Group().add(line, floor, taken).rotateX(-Math.PI / 2))
  return {
    root,
    show(owner: Team | null, taker: Team | null, progress: number, isDouble: boolean) {
      const color = owner === null ? NEUTRAL : TEAM_COLORS[owner]
      line.material.color.set(isDouble ? GOLD : color)
      floor.material.color.set(color)
      floor.visible = owner !== null
      taken.visible = taker !== null && progress > 0
      if (taker !== null) taken.material.color.set(TEAM_COLORS[taker])
      taken.scale.set(progress || 1, progress || 1, 1)
    },
  }
}

/** The three corners of Copá la cuadra. */
export function createCorners(city: City, sound: Sound, models: ReturnType<typeof dropModels>): Goals {
  const root = new THREE.Group()
  let edge: Edge
  let corners: ReturnType<typeof paintCorner>[] = []
  let fences: { root: THREE.Group; isOn: boolean; since: number }[] = []
  let double: ReturnType<typeof paintDouble> | null = null
  let doubleSince = 0

  function paint(next: CornersState) {
    if (!corners.length) corners = next.corners.map(({ x }) => {
      const corner = paintCorner(next.corner_half_length * 2, edge.road)
      const at = city.pointOn(edge, edge.length / 2 + x)
      corner.root.position.set(at.x, city.groundAt(at.x, at.z) + LIFT, at.z)
      corner.root.rotation.y = Math.atan2(edge.dx, edge.dz)
      const fence = models.fence(next.corner_half_length * 2, edge.road)
      fence.visible = false
      fences = [...fences, { root: fence, isOn: false, since: 0 }]
      corner.root.add(fence)
      if (x === 0) corner.root.add(double = paintDouble())
      root.add(corner.root)
      return corner
    })
    next.corners.forEach(({ x, owner, taker, progress, closed_by }, i) => {
      corners[i].root.visible = true
      corners[i].show(owner, taker, progress, next.is_double && x === 0)
      const isOn = closed_by !== null
      if (fences[i].isOn !== isOn) fences[i] = { ...fences[i], isOn, since: performance.now() }
    })
    if (next.is_double && !double!.visible) doubleSince = performance.now()
    double!.visible = next.is_double
  }

  return {
    root,
    pace: () => 1,
    holds: () => false,
    pins: () => [],
    show(next, before, mine) {
      if (!('corners' in next)) return
      paint(next)
      double!.rotation.y = mine === 0 ? Math.PI : 0
      if (!before || !('corners' in before) || mine === undefined) return
      next.corners.forEach(({ owner }, i) => { if (owner !== null && owner !== before.corners[i].owner) sound.play(owner === mine ? 'bien' : 'mal') })
    },
    update(t) {
      const now = performance.now()
      for (const { root: fence, isOn, since } of fences) if (isOn || fence.visible) fence.visible = moveFence(fence, isOn, (now - since) / 1000)
      if (double?.visible) double.scale.setScalar(pop((now - doubleSince) / 1000, 0.5) * (1 + 0.04 * Math.sin(t * 4)))
    },
    clear() { for (const { root } of corners) root.visible = false },
    move(place) {
      if (place.kind !== 'cuadra') return
      edge = place.edge
      root.clear()
      corners = []
      fences = []
    },
  }
}
