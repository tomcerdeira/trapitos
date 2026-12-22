import ahiUrl from './ahi.mp3'
import crunchUrl from './crunch.mp3'
import tallAv1 from './park-p-av1.mp4'
import tall from './park-p.mp4'
import wideAv1 from './park-w-av1.mp4'
import wide from './park-w.mp4'
import perfectUrl from './perfect.mp3'

/** Centimetres from the wheel to the kerb, one value every 0.2 s of the clip. */
const GAP = [188.3, 174.3, 160.9, 148.1, 135.9, 124.3, 113.2, 102.7, 92.7, 83.2, 74.2, 65.7, 57.7, 50.2, 43.1, 36.5, 30.3, 24.5, 19.1, 14.1, 9.4, 5.2, 1.2, 0, 0]
const STEP = 0.2
/** Below this the number is hidden: from here you use your eyes. */
const BLIND = 60
/** Cards with a picture exist up to this score (scripts/build-cards.mjs). */
const CARDS = 30
const BEST = 'trapitos-cordon'

type Lang = 'en' | 'es'
type Words = Record<Lang, string>

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
const lang = (): Lang => (document.documentElement.lang === 'es' ? 'es' : 'en')
/** Both languages go in the page and the CSS shows one, like the rest of the text. */
function say(el: HTMLElement, words: Words): void {
  el.replaceChildren(...(['en', 'es'] as const).map((l) => Object.assign(document.createElement('span'), { lang: l, textContent: words[l] })))
}
export function gapAt(time: number): number {
  const at = Math.min(Math.max(time / STEP, 0), GAP.length - 1), i = Math.floor(at)
  return GAP[i] + ((GAP[i + 1] ?? 0) - GAP[i]) * (at - i)
}

function readBest(): number {
  try { return Number(localStorage.getItem(BEST)) || Infinity } catch { return Infinity }
}
function saveBest(cm: number): void {
  try { localStorage.setItem(BEST, String(cm)) } catch (e) { console.warn('Score not saved', e) }
}

function verdict(cm: number, target: number | null, best: number): Words {
  if (!cm) return { en: 'Crunch. That was the kerb. The driver wants a word.', es: 'Crunch. Ese era el cordón. El dueño quiere hablar con vos.' }
  if (target && cm < target) return { en: `You beat the ${target} cm. Send it back.`, es: `Le ganaste a los ${target} cm. Devolvésela.` }
  if (target) return { en: `The one to beat is ${target} cm. Go again.`, es: `Hay que bajar de ${target} cm. Dale otra vez.` }
  if (cm < best && best < Infinity) return { en: `New record. It was ${best} cm.`, es: `Récord nuevo. Era ${best} cm.` }
  if (cm <= 3) return { en: 'A work of art. Charge double.', es: 'Una pinturita. Cobrale doble.' }
  if (cm <= 10) return { en: 'Good park. That is a tip.', es: 'Bien clavado. Eso es propina.' }
  if (cm <= 30) return { en: 'It fits. The driver is not impressed.', es: 'Y... entró. El dueño ni te mira.' }
  return { en: 'A bus fits in that gap.', es: 'Ahí entra un colectivo.' }
}

export function startPark(still: boolean): void {
  const box = $('park'), film = $<HTMLVideoElement>('taxi'), gap = $('gap'), ahi = $<HTMLButtonElement>('ahi')
  const asked = Number(new URLSearchParams(location.search).get('reto'))
  const target = Number.isInteger(asked) && asked > 0 && asked < 200 ? asked : null
  if (target) say($('ask'), { en: `Someone stopped it ${target} cm from the kerb. Beat that.`, es: `Alguien lo dejó a ${target} cm del cordón. Ganale.` })

  const portrait = matchMedia('(max-width: 760px) and (orientation: portrait)').matches
  const av1 = film.canPlayType('video/mp4; codecs="av01.0.05M.08"') !== ''
  film.src = portrait ? (av1 ? tallAv1 : tall) : av1 ? wideAv1 : wide

  const sounds = { ahi: new Audio(), crunch: new Audio(), perfect: new Audio() }
  const play = (name: keyof typeof sounds, url: string): void => {
    const a = sounds[name]
    a.src ||= url
    a.currentTime = 0
    void a.play().catch(() => {}) // silent mode: the game works the same
  }

  /** The first pass only shows how it works: hitting the kerb counts from the second one. */
  let tried = false
  const roll = (): void => {
    box.dataset.state = 'roll'
    delete box.dataset.crash
    film.currentTime = 0
    film.playbackRate = tried ? 1 + Math.random() * 0.9 : 1
    void film.play().catch(() => {}) // power saving: the first press of the button starts it
  }

  const finish = (byKey = false): void => {
    film.pause()
    tried = true
    const cm = Math.round(gapAt(film.currentTime)), best = readBest()
    box.dataset.state = 'done'
    box.toggleAttribute('data-crash', !cm)
    box.querySelector('.shout')!.textContent = cm ? '¡Ahí!' : '¡Crunch!'
    $('score').textContent = cm ? `${cm} cm` : '0 cm'
    say($('verdict'), verdict(cm, target, best))
    if (cm && cm < best) saveBest(cm)
    play(cm ? 'ahi' : 'crunch', cm ? ahiUrl : crunchUrl)
    if (cm && cm <= 3) setTimeout(() => play('perfect', perfectUrl), 350)
    navigator.vibrate?.(cm ? 30 : [60, 40, 90])
    share(cm)
    if (byKey) $('again').focus({ preventScroll: true })
  }

  const share = (cm: number): void => {
    const url = `${location.origin}${cm && cm <= CARDS ? `/r/${cm}` : '/'}`
    const words: Words = cm
      ? { en: `I stopped a taxi ${cm} cm from the kerb with a rag. Can you get closer?`, es: `Frené un taxi a ${cm} cm del cordón con un trapo. ¿Lo dejás más cerca?` }
      : { en: 'I parked a taxi on top of the kerb. Do better.', es: 'Subí un taxi al cordón. Hacelo mejor.' }
    const text = words[lang()]
    $<HTMLAnchorElement>('wa').href = `https://wa.me/?${new URLSearchParams({ text: `${text}\n${url}` })}`
    $<HTMLAnchorElement>('x').href = `https://x.com/intent/post?${new URLSearchParams({ text, url })}`
    $('copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(`${text}\n${url}`)
        say($('copy'), { en: 'Copied', es: 'Copiado' })
      } catch (e) {
        console.warn('Clipboard blocked', e)
        prompt('', url)
      }
    }
    say($('copy'), { en: 'Copy link', es: 'Copiar link' })
  }

  // pointerdown, not click: a click waits for the finger to lift and costs several centimetres.
  const press = (byKey = false): void => { if (film.paused) roll(); else finish(byKey) }
  ahi.addEventListener('pointerdown', (e) => { e.preventDefault(); press() })
  ahi.addEventListener('click', (e) => { if (!e.detail) press(true) }) // keyboard and screen readers
  $('again').addEventListener('click', roll)
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || scrollY > innerHeight / 2 || (e.target as HTMLElement).closest('a, button, video')) return
    e.preventDefault()
    if (box.dataset.state === 'done') roll(); else press(true)
  })
  film.addEventListener('ended', () => { if (tried) finish(); else roll() })

  const count = (): void => {
    if (box.dataset.state === 'roll') {
      const cm = Math.round(gapAt(film.currentTime))
      gap.textContent = cm < BLIND ? '??' : String(cm)
    }
    requestAnimationFrame(count)
  }
  count()

  // It waits off screen, so nobody hits the kerb while they read below.
  new IntersectionObserver(([e]) => {
    if (box.dataset.state !== 'roll') return
    if (!e.isIntersecting) film.pause()
    else if (!still) roll()
  }, { threshold: 0.3 }).observe(box)
  if (still) film.removeAttribute('autoplay')
}
