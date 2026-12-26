import * as THREE from 'three'
import { clearLine, insideBuilding, overlaps, solids, topOf } from '../people/solid'
import { doorstep } from './cuadra'
import { near, type Cuadra, type World } from './world'

export function sceneSpot({ city, player, camera }: World, home: Cuadra) {
  const { edge } = home
  const at = city.onEdge(edge, player.pos.x, player.pos.z)
  const door = doorstep(city, home)
  const curb = Math.sign(Math.abs(at.side) > 1 ? at.side : city.onEdge(edge, door.x, door.z).side) || 1
  camera.updateMatrixWorld()
  const screen = new THREE.Vector3()
  const boxes = solids.near(player.pos.x, player.pos.z, 36).filter(b => !b.loose)
  const margin = Math.min(9, edge.length / 2)
  const width = (edge.width - edge.road) / 2
  let best = Infinity
  let spot = { center: at.t, side: curb, walk: width / 2 }
  for (const side of [curb, -curb]) for (const walk of [width / 2, Math.min(width - 0.6, 2.55)]) {
    for (let offset = -17; offset <= 17; offset++) {
      const center = THREE.MathUtils.clamp(at.t + offset, margin, edge.length - margin)
      const origin = city.pointOn(edge, center, side * (edge.road / 2 + walk))
      const d = near(camera.position, origin)
      screen.set(origin.x, 1.4, origin.z).project(camera)
      const off = Math.max(Math.abs(screen.x), Math.abs(screen.y))
      const distance = near(player.pos, origin)
      let score = Math.abs(distance - 8) + Math.min(off, 2) * 16
      if (distance < 5) score += 90
      if (screen.z > 1 || screen.z < -1) score += 320
      else if (off > 0.86) score += 145 + Math.min(90, (off - 0.86) * 95)
      if (distance > 15) score += (distance - 15) * 1.5
      if (score >= best) continue
      const height = city.groundAt(origin.x, origin.z)
      if (!height) score += 200
      if (score >= best) continue
      const nearby = boxes.filter(b => near(b, origin) < 6.5 + Math.max(b.halfLen, b.halfWidth))
      for (let i = -5; i <= 5 && score < best; i++) {
        const p = city.pointOn(edge, center + i, side * (edge.road / 2 + walk))
        const front = city.pointOn(edge, center + i, side * (edge.road / 2 + walk - 1.12))
        const middle = Math.abs(i) <= 2
        if (insideBuilding(city, p.x, p.z, 0.55) || near(p, player.pos) < 1.2 || nearby.some(b => overlaps(b, p.x, p.z, 0.72))) score += middle ? 90 : 30
        else if (nearby.some(b => !b.low && overlaps(b, front.x, front.z, 0.8))) score += middle ? 60 : 20
        if (Math.abs(i) === 4 && !city.groundAt(p.x, p.z)) score += 55
      }
      if (score >= best) continue
      if (!clearLine(city, camera.position, origin, 0.12)) score += 60
      for (let j = 0.5; j < Math.min(d, 36); j += 0.45) {
        const k = j / d
        const x = camera.position.x + (origin.x - camera.position.x) * k
        const z = camera.position.z + (origin.z - camera.position.z) * k
        const y = (camera.position.y - height) * (1 - k) + 1.25 * k
        if (boxes.some(b => !b.low && topOf(b) > y && overlaps(b, x, z, 0.24))) { score += 38; break }
      }
      if (score < best) { spot = { center, side, walk }; best = score }
    }
  }
  return spot
}
