import './online.css'

const page = document.documentElement
export const banner = document.querySelector<HTMLButtonElement>('#online')!
export const waitlist = document.querySelector<HTMLDialogElement>('#waitlist')!
/** False after joining, and inside the game's own frame. */
export const hasBanner = (): boolean => !page.classList.contains('no-online')

const form = waitlist.querySelector('form')!, send = form.querySelector('button')!
const joined = document.querySelector<HTMLElement>('#joined')!, failed = document.querySelector<HTMLElement>('#failed')!
banner.addEventListener('click', () => { waitlist.showModal(); form.querySelector('input')!.focus() })
waitlist.querySelector('.close')!.addEventListener('click', () => waitlist.close())
waitlist.addEventListener('close', () => { if (!joined.hidden) page.classList.add('no-online') })
form.addEventListener('submit', async (event) => {
  event.preventDefault()
  send.disabled = true
  failed.hidden = true
  try {
    const body = JSON.stringify({ email: new FormData(form).get('email'), lang: page.lang.slice(0, 2) })
    const answer = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    try { localStorage.setItem('trapitos-online', '1') } catch (e) { console.warn('The banner comes back on the next visit', e) }
    form.hidden = true
    joined.hidden = false
    if (waitlist.open) joined.focus()
    else page.classList.add('no-online')
  } catch (e) {
    console.error('Email not saved', e)
    failed.hidden = false
  } finally { send.disabled = false }
})
