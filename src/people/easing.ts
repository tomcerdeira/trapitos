export type V3 = [number, number, number]
export const TAU = Math.PI * 2
const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
/** Goes up from `a` to `b`, stays at 1, and goes down from `c` to `d`. */
export const hold = (t: number, a: number, b: number, c: number, d: number) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))
