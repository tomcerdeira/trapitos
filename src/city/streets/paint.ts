import * as THREE from 'three'

const S = 256
type G = CanvasRenderingContext2D

function shaft(g: G) {
  g.fillRect(S * 0.44, S * 0.36, S * 0.12, S * 0.6)
  g.beginPath(); g.moveTo(S * 0.5, S * 0.04); g.lineTo(S * 0.72, S * 0.38); g.lineTo(S * 0.28, S * 0.38); g.fill()
}
function turn(g: G, right: boolean) {
  g.save()
  if (!right) { g.translate(S, 0); g.scale(-1, 1) }
  g.fillRect(S * 0.32, S * 0.3, S * 0.12, S * 0.66)
  g.fillRect(S * 0.32, S * 0.3, S * 0.3, S * 0.08)
  g.beginPath(); g.moveTo(S * 0.9, S * 0.34); g.lineTo(S * 0.6, S * 0.16); g.lineTo(S * 0.6, S * 0.52); g.fill()
  g.restore()
}
function bike(g: G) {
  g.lineWidth = 11
  for (const x of [0.27, 0.73]) { g.beginPath(); g.arc(S * x, S * 0.64, S * 0.17, 0, 7); g.stroke() }
  g.beginPath()
  for (const [i, p] of [[0.27, 0.64], [0.4, 0.4], [0.66, 0.4], [0.5, 0.64], [0.4, 0.4], [0.5, 0.64], [0.27, 0.64]].entries()) g[i ? 'lineTo' : 'moveTo'](S * p[0], S * p[1])
  g.moveTo(S * 0.73, S * 0.64); g.lineTo(S * 0.63, S * 0.28); g.lineTo(S * 0.74, S * 0.26)
  g.moveTo(S * 0.33, S * 0.33); g.lineTo(S * 0.46, S * 0.33)
  g.stroke()
}

let tex: THREE.CanvasTexture | null = null
/** Pictogramas de calzada: derecho, izquierda, derecha, bici. */
export function paintTexture(): THREE.Texture {
  if (tex) return tex
  const c = document.createElement('canvas')
  c.width = S * 4
  c.height = S
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, S)
  g.fillStyle = g.strokeStyle = '#fff'
  for (const [i, draw] of [shaft, (q: G) => turn(q, false), (q: G) => turn(q, true), bike].entries()) { g.save(); g.translate(i * S, 0); draw(g); g.restore() }
  tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 8
  return tex
}
