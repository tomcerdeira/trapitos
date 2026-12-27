/** Where the player looks at the table from, in meters. The 3D camera and the cards on the screen share it, so the cards lie on the wood. Zero is the middle of the table top. */
export interface Vista { fov: number; up: number; back: number; pitch: number }
const UPRIGHT: Vista = { fov: 60, up: 1.15, back: 1.1, pitch: 0.72 }
const WIDE: Vista = { fov: 52, up: 1.15, back: 1.1, pitch: 0.72 }

export const vista = (aspect: number): Vista => (aspect < 1 ? UPRIGHT : WIDE)
/** A point as the camera sees it: right, up and how far. */
export function see({ up, back, pitch }: Vista, x: number, y: number, z: number): { x: number; y: number; far: number } {
  const [s, c] = [Math.sin(pitch), Math.cos(pitch)]
  return { x, y: (y - up) * c + (back - z) * s, far: (back - z) * c - (y - up) * s }
}
