import { startCount, startJoin, startWants } from './waitlist'

const page = document.documentElement
export const banner = document.querySelector<HTMLButtonElement>('#online')!
export const waitlist = document.querySelector<HTMLDialogElement>('#waitlist')!
export const hasBanner = (): boolean => !page.classList.contains('no-online')

let step: 'email' | 'wants' | 'thanks' = 'email'

function show(next: typeof step): void {
  step = next
  waitlist.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = !el.dataset.step!.split(' ').includes(next) })
  waitlist.querySelector<HTMLElement>(next === 'wants' ? 'form .said' : '.said[data-step]')!.focus()
  if (!waitlist.open) page.classList.add('no-online')
}

startCount(hasBanner)
const [join, tell] = waitlist.querySelectorAll('form')
startJoin(join, () => show('wants'))
startWants(tell, () => new FormData(join).get('email'), () => show('thanks'))

banner.addEventListener('click', () => { waitlist.showModal(); if (step === 'email') waitlist.querySelector('input')!.focus() })
waitlist.querySelector('.close')!.addEventListener('click', () => waitlist.close())
waitlist.addEventListener('close', () => { if (step !== 'email') page.classList.add('no-online') })
