import { type Rng, pick } from '../../rules'
import type { Zone } from './zones'
import { ROOF, STYLE, type StyleId } from './styles'

const hex = (list: string): number[] => list.split(' ').map((s) => parseInt(s, 16))

const WALLS: Record<Zone['palette'], number[]> = {
  boca: hex('1d72b4 f0b42a cf3f2c 279a60 ea7830 dc6286 26a3a5 f0e2bd 7e58b0 8fc046 3d8fd0 ecc94a b5322a'),
  casco: hex('d3b183 c48d7a e3d9c1 b3b99b bab4a6 b46c50 9aabb0 d9c79d c9a29a a8a08e e6e0d0 cfa765'),
  paris: hex('d6ccb8 cbc1ae ddd5c4 c2b8a6 d0c8b9 b9ae9b e2dccd'),
  gris: hex('c8c2b4 b2ab9d d4cdbe a39b8d c3b596 bdb7ad 9c9a94 d9d4c8 b7a88c a98f78'),
  barrio: hex('d9cfb8 c7b08c d2b39a e4dfd2 b8bfae bfa58f a9b4b5 cdbf9f dcd0c0 b98f74 c9c5ba 9db09a 8fb7c4 d98f72 e6c56a 7fa88c c4705a'),
  soho: hex('efe9dc e0a458 c4603f 3f7d78 2f4a4d d98c8c f2ead6 8fae7f 5b7fa3 b5533c e8c9a0 3a3f45 d9b44a'),
  norte: hex('f1ece1 e2d9c8 b4674a d8cbb4 a55a42 cfd3d2 e9dfc9 8e9a9c c9a27c f4f1ea'),
}
const BRICKS = hex('9a5a43 8b4d3a a8674c 94604c 7f4938')
const GLASS = hex('8fa3ad 7f97a3 9fb0b4 7d8f9e a5aaa6 6f8796')
const TRIMS = hex('ece4d2 e3dac5 d8cfbc f0ebdf cfc6b2')
const BOCA_TRIMS = hex('e9c23c e9e4d6 2f6f9f b13a2c 2b7a55 e0782f')
const PARTY = hex('a89f90 978e80 b6ad9d 8d857a a39184 bcb5a8')

export const bricks = (rng: Rng): number => pick(rng, BRICKS)
export const partyColor = (rng: Rng): number => pick(rng, PARTY)

export function wallColor(style: StyleId, zone: Zone, rng: Rng): number {
  if (style === STYLE.dock) return pick(rng, BRICKS)
  if (style === STYLE.vidrio) return pick(rng, GLASS)
  if (style === STYLE.frances) return pick(rng, WALLS.paris)
  if (style === STYLE.chapa) return pick(rng, WALLS.boca)
  if (style === STYLE.galpon) return pick(rng, WALLS.gris)
  return pick(rng, WALLS[zone.palette === 'boca' && rng() < 0.12 ? 'casco' : zone.palette])
}
export function trimColor(style: StyleId, wall: number, rng: Rng): number {
  if (style === STYLE.chapa) return pick(rng, BOCA_TRIMS)
  if (style === STYLE.frances) return wall
  if (style === STYLE.vidrio) return pick(rng, hex('6e757a 4b5156 a8adaf'))
  return pick(rng, TRIMS)
}

/** Roof: type and color. From the air this is the city. */
export function roofFor(style: StyleId, zone: Zone, floors: number, rng: Rng): { kind: number; color: number } {
  const r = rng()
  if (style === STYLE.chapa || style === STYLE.galpon) return { kind: ROOF.chapa, color: pick(rng, hex('8d9194 a3a6a6 7c7f82 8c5a44 6f4a3c b0b2b0 7d8f8a')) }
  if (style === STYLE.dock) return { kind: ROOF.teja, color: pick(rng, hex('8f5a45 7e4c3c')) }
  if (floors <= 2 && r < 0.16) return { kind: ROOF.teja, color: pick(rng, hex('a35b3f 93513a b0694a')) }
  if (floors <= 2 && r < 0.3) return { kind: ROOF.chapa, color: pick(rng, hex('9a9d9e 85888a 8a5f4c b4b5b2')) }
  if (r < 0.52) return { kind: ROOF.baldosa, color: pick(rng, hex('a5644b 985a45 b07357 8f5644')) }
  if (r < 0.52 + zone.green * 0.08) return { kind: ROOF.verde, color: pick(rng, hex('5f7a3c 6d8445 54703a')) }
  if (r < 0.8) return { kind: ROOF.membrana, color: pick(rng, hex('b9bbba a7a9a8 c9cac6 989a9a')) }
  if (r < 0.9) return { kind: ROOF.brea, color: pick(rng, hex('4b4a49 575553 62605d')) }
  return { kind: ROOF.cemento, color: pick(rng, hex('97928a 8a857d a8a299')) }
}
