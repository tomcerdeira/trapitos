import { film } from '../landing/film'
import { saveOutfit } from './account'

/** One picture for each place in OUTFITS of room.ts. They go over the same spot of street.webp. */
const pictures = import.meta.glob<string>('./outfits/*.webp', { eager: true, query: '?url', import: 'default' })
const COUNT = Object.keys(pictures).length
const around = (i: number): number => (i + COUNT) % COUNT

async function load(i: number): Promise<string> {
  const image = Object.assign(new Image(), { src: pictures[`./outfits/${i}.webp`] })
  await image.decode().catch((e: unknown) => console.warn('No picture of the outfit', e))
  return image.src
}

export function startOutfit(box: HTMLElement, failed: HTMLElement, ended: () => void) {
  const [street, clothes] = box.querySelectorAll('img')
  let saved = 0, worn = 0, saving = false, touched = false

  async function draw(i: number): Promise<void> {
    worn = i
    const [picture] = await Promise.all([load(i), street.decode().catch(() => null)])
    if (worn !== i) return
    clothes.src = picture
    box.querySelectorAll('.place').forEach((el) => { el.textContent = `${i + 1} / ${COUNT}` })
    box.classList.add('on')
    void load(around(i + 1))
    void load(around(i - 1))
  }

  /** One request at a time, so the last choice is the one that stays. */
  async function save(): Promise<void> {
    if (saving) return
    saving = true
    failed.hidden = true
    while (worn !== saved) {
      const outfit = worn, answer = await saveOutfit(outfit)
      if (answer === 'saved') saved = outfit
      else if (answer === 'ended') {
        saved = worn
        ended()
      } else if (worn === outfit) {
        failed.hidden = false
        void draw(saved)
      }
    }
    saving = false
  }

  function turn(by: number): void {
    touched = true
    void draw(around(worn + by))
    void save()
  }
  const [back, next] = box.querySelectorAll('button')
  back.addEventListener('click', () => turn(-1))
  next.addEventListener('click', () => turn(1))
  addEventListener('keydown', (e) => {
    if (!box.offsetParent || film.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key === 'ArrowLeft') turn(-1)
    if (e.key === 'ArrowRight') turn(1)
  })
  addEventListener('pagehide', () => { if (saving && worn !== saved) void saveOutfit(worn) })

  const wear = (outfit: number): void => {
    saved = outfit
    touched = false
    failed.hidden = true
    void draw(outfit)
  }
  /** The answer of the server can come after the player changed the outfit. */
  return { wear, check: (outfit: number): void => { if (!touched && outfit !== worn) wear(outfit) } }
}
