import { t } from './idioma'

type Child = Node | string | null | false
type Props = Record<string, string | number | boolean | ((e: never) => void)>

/** h('button.lleno', { type: 'button', onclick }, 'Jugar') */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = spec.split('.')
  const el = document.createElement(tag) as HTMLElementTagNameMap[K]
  if (cls.length) el.className = cls.join(' ')
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2), v as unknown as EventListener)
    else if (typeof v === 'boolean') el.toggleAttribute(k, v)
    else el.setAttribute(k, k === 'aria-label' ? t(String(v)) : String(v))
  }
  el.append(...kids.filter((k): k is Node | string => k !== null && k !== false).map((k) => (typeof k === 'string' ? t(k) : k)))
  return el
}

export const show = (el: HTMLElement, on: boolean) => { if (el.hidden === on) el.hidden = !on }
export const text = (el: HTMLElement, v: string) => { const s = t(v); if (el.textContent !== s) el.textContent = s }
/** `aria-label` puesto después de crear el elemento. */
export const label = (el: HTMLElement, v: string) => el.setAttribute('aria-label', t(v))
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const calm = matchMedia('(prefers-reduced-motion: reduce)')
const small = matchMedia('(max-width: 700px) and (orientation: portrait), (max-height: 460px)')
/** `touch` sigue a Input.touch: en una notebook táctil cambia según lo que se use. */
export const device = { touch: matchMedia('(pointer: coarse)').matches, get compact() { return small.matches } }

export function replay(el: HTMLElement, cls: string) {
  el.classList.remove(cls)
  void el.offsetWidth
  el.classList.add(cls)
}

/** Ajusta el bitmap al tamaño CSS y deja el contexto en píxeles CSS. */
export function sized(cv: HTMLCanvasElement, w: number, hgt: number): CanvasRenderingContext2D {
  const k = Math.min(2.5, devicePixelRatio || 1)
  const [W, H] = [Math.round(w * k), Math.round(hgt * k)]
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  const g = cv.getContext('2d')!
  g.setTransform(k, 0, 0, k, 0, 0)
  return g
}

/** Corre fn(0..1) por cuadro. Devuelve cómo cortarlo. */
export function animate(ms: number, fn: (f: number) => void, end?: () => void): () => void {
  const t0 = performance.now()
  let id = 0
  const step = () => {
    const f = Math.min(1, (performance.now() - t0) / ms)
    fn(f)
    if (f < 1) id = requestAnimationFrame(step)
    else end?.()
  }
  step()
  return () => cancelAnimationFrame(id)
}
