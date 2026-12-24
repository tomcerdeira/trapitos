import type { PhotoPartner } from '../people/types'
import { device, h, replay, show, sized, text } from './dom'
import { LOGO, paintLogo } from './logo'
import { shareButtons } from './results'
import type { Sheets } from './sheet'
import type { Hud, SelfiePose } from './types'

const POSES: [SelfiePose, string][] = [['selfieTrapo', 'Trapo arriba'], ['selfiePulgar', 'Pulgar'], ['selfieDedos', 'Dedos en V'], ['selfieBeso', 'Beso'], ['selfieFuerza', 'Músculo'], ['selfieSaludo', 'Saludo']]
const COMPANY: [PhotoPartner | null, string][] = [[null, 'Solo'], ['novia', 'Con Yamila'], ['perro', 'Con el perro'], ['ayudante', 'Con ayudante']]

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
      const key = (k: string) => !device.touch && h('kbd.tecla', {}, k)
      const poses = POSES.map(([p, name], i) => h('button.btn', { type: 'button', 'aria-pressed': 'false', onclick: () => pose(p) }, key(String(i + 1)), name))
      let selected = POSES[0][0]
      let guest = 0
      const company = h('button.btn', { type: 'button', onclick: () => {
        guest = (guest + 1) % COMPANY.length
        text(company, COMPANY[guest][1])
        pose(selected)
      } }, COMPANY[guest][1])
      const row = h('div.poses', { hidden: true }, ...poses, company)
      let selfie = false
      const pose = (p: SelfiePose) => { POSES.forEach(([q], i) => poses[i].setAttribute('aria-pressed', String(p === q))); selected = p; a.selfie?.(p, COMPANY[guest][0]) }
      const flip = () => { selfie = !selfie; show(row, selfie); turn.setAttribute('aria-pressed', String(selfie)); if (selfie) pose(POSES[0][0]); else a.selfie?.(null) }
      const turn = h('button.btn', { type: 'button', 'aria-pressed': 'false', onclick: flip }, key('S'), 'Selfie')
      el = h('section.foto', { 'aria-label': 'Modo foto' }, h('div.tercios'), sign,
        h('div.abajo', {}, h('span.ayuda', {}, device.touch ? 'Arrastrá y pellizcá' : 'Arrastrá y usá la rueda'), row,
          h('div.mandos', {}, h('button.btn', { type: 'button', onclick: a.close }, 'Volver'),
            h('button.tiro', { type: 'button', 'aria-label': 'Sacar la foto', onclick: shoot }),
            a.selfie ? turn : h('span'))), flash)
      host.append(el)
      const w = sign.clientWidth
      paintLogo(sized(sign, w, (w * LOGO.h) / LOGO.w), 0, 0, w)
      keys = new AbortController()
      addEventListener('keydown', (e) => {
        if (e.repeat) return
        if (e.key === 'Escape') a.close()
        if (e.target === company && (e.key === 'Enter' || e.key === ' ')) return
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shoot() }
        if (e.key.toLowerCase() === 's' && a.selfie) flip()
        const p = POSES[Number(e.key) - 1]
        if (p && selfie) pose(p[0])
      }, { signal: keys.signal })
    },
  }
}

export const showShot = (sheets: Sheets): Hud['shot'] => (card, a) => {
  const note = h('p.nota', { hidden: true })
  const [share, tweet] = shareButtons({ share: a.share, tweet: () => void a.tweet().then((copied) => { text(note, copied ? 'La foto quedó copiada. Pegala en el posteo.' : 'La foto quedó guardada. Sumala al posteo.'); show(note, true) }) })
  share.classList.add('lleno')
  sheets.show({ kind: 'toma', label: 'Tu foto', onEsc: a.again }, h('section.hoja.toma', {},
    h('div.tarjeta', {}, card), note,
    h('div.cola', {}, share, tweet, h('button.btn', { type: 'button', onclick: a.save }, 'Guardar'), h('button.btn', { type: 'button', onclick: a.again }, 'Sacar otra'))))
}
