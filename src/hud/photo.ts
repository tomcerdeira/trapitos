import { device, h, replay, sized } from './dom'
import { LOGO, paintLogo } from './logo'
import type { Hud } from './types'

/** Encuadre de foto: tercios, firma y disparador. */
export function createPhoto(host: HTMLElement): { set: Hud['photo']; off(): void } {
  let el: HTMLElement | null = null
  let keys: AbortController | null = null
  const off = () => { keys?.abort(); el?.remove(); el = null }
  return {
    off,
    set(on, a) {
      off()
      if (!on) return
      const sign = h('canvas.firma', { 'aria-hidden': 'true' })
      const flash = h('div.flash')
      const shoot = () => { replay(flash, 'on'); a.shoot() }
      el = h('section.foto', { 'aria-label': 'Modo foto' }, h('div.tercios'), sign,
        h('div.mandos', {}, h('button.btn', { type: 'button', onclick: a.close }, 'Volver'),
          h('button.tiro', { type: 'button', 'aria-label': 'Sacar la foto', onclick: shoot }),
          h('span.ayuda', {}, device.touch ? 'Arrastrá y pellizcá' : 'Arrastrá y usá la rueda')), flash)
      host.append(el)
      const w = sign.clientWidth
      paintLogo(sized(sign, w, (w * LOGO.h) / LOGO.w), 0, 0, w)
      keys = new AbortController()
      addEventListener('keydown', (e) => {
        if (e.repeat) return
        if (e.key === 'Escape') a.close()
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shoot() }
      }, { signal: keys.signal })
    },
  }
}
