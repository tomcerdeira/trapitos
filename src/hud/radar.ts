import type { Vec2 } from '../core/types'
import type { Grid } from '../online/grid'
import type { Team } from '../online/socket'
import { h, show, sized } from './dom'
import { TEAM_COLORS } from './teams'

const MARGIN = 7

export interface Radar {
  grid: Grid
  halfLength: number
  halfWidth: number
  poles: readonly [Vec2, Vec2]
  rags: readonly (Vec2 & { team: Team; isLoose: boolean })[]
  /** `heading` is only for the player. */
  people: readonly (Vec2 & { team: Team; heading: number | null })[]
}

/** The arena from above, with the rags, the teammates and the rivals who carry a rag. */
export function createRadar() {
  const el = h('canvas.radar', { hidden: true, 'aria-hidden': 'true' })
  let walls: { grid: Grid; picture: HTMLCanvasElement } | null = null
  return {
    el,
    draw(now: Radar | null, t: number) {
      show(el, !!now)
      if (!now || !el.clientWidth) return
      const [w, hgt] = [el.clientWidth, el.clientHeight], g = sized(el, w, hgt)
      const k = Math.min((w - MARGIN * 2) / now.halfLength, (hgt - MARGIN * 2) / now.halfWidth) / 2
      const at = ({ x, z }: Vec2) => [w / 2 + x * k, hgt / 2 + z * k] as const
      if (walls?.grid !== now.grid) walls = { grid: now.grid, picture: now.grid.picture('rgba(255, 246, 224, 0.34)') }
      g.clearRect(0, 0, w, hgt)
      g.drawImage(walls.picture, w / 2 - now.halfLength * k, hgt / 2 - now.halfWidth * k, now.halfLength * 2 * k, now.halfWidth * 2 * k)
      const dot = (p: Vec2, r: number, color: string, isFull = true) => {
        g.beginPath()
        g.arc(...at(p), r, 0, Math.PI * 2)
        g.fillStyle = g.strokeStyle = color
        g.lineWidth = 2
        if (isFull) g.fill()
        else g.stroke()
      }
      now.poles.forEach((pole, team) => dot(pole, 6, TEAM_COLORS[team], false))
      for (const { heading, team, ...p } of now.people) {
        if (heading === null) { dot(p, 3, TEAM_COLORS[team]); continue }
        const [x, y] = at(p)
        g.save()
        g.translate(x, y)
        g.rotate(heading)
        g.beginPath()
        g.moveTo(7, 0)
        g.lineTo(-5, 4.5)
        g.lineTo(-5, -4.5)
        g.fillStyle = '#fff'
        g.fill()
        g.restore()
      }
      for (const { team, isLoose, ...p } of now.rags) {
        const [x, y] = at(p), r = isLoose ? 5 + Math.sin(t * 8) : 4
        g.fillStyle = TEAM_COLORS[team]
        g.strokeStyle = '#0e1019'
        g.lineWidth = 1.5
        g.beginPath()
        g.rect(x - r, y - r * 0.8 - (isLoose ? 7 : 0), r * 2, r * 1.5)
        g.fill()
        g.stroke()
      }
    },
  }
}
