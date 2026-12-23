import './sheets.css'
import { h, label } from './dom'

export interface SheetOptions { kind: string; label: string; side?: boolean; onEsc?: () => void; toggle?: string; onKey?: (key: string) => void }
export interface Sheets { readonly open: boolean; show(o: SheetOptions, body: HTMLElement): void; close(): void }

const FOCUS = 'button:not(:disabled), a[href], summary'

/** One panel at a time, with focus trapped inside. */
export function createSheets(host: HTMLElement, changed: () => void): Sheets {
  let back: HTMLElement | null = null
  let kind = ''
  let keys: AbortController | null = null
  let before: Element | null = null

  const close = () => {
    if (!back) return
    keys?.abort()
    back.remove()
    back = null
    changed()
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
  }

  const onKeydown = (o: SheetOptions, body: HTMLElement, e: KeyboardEvent) => {
    e.stopPropagation()
    if (o.onEsc && (e.key === 'Escape' || (e.key === o.toggle && !e.shiftKey))) { e.preventDefault(); if (!e.repeat) o.onEsc(); return }
    const step = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : e.key === 'ArrowDown' || e.key === 'Tab' ? 1 : 0
    if (step) {
      const all = [...body.querySelectorAll<HTMLElement>(FOCUS)].filter((x) => x.offsetParent)
      const i = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(Math.max(i, step < 0 ? 0 : -1) + step + all.length) % all.length]?.focus()
      return
    }
    if (!e.repeat) o.onKey?.(e.key)
    else if (e.key === 'Enter') e.preventDefault() // a held key does not buy twice
  }

  return {
    get open() { return back !== null },
    close,
    show(o, body) {
      const again = back !== null && kind === o.kind
      const scroll = again ? back!.querySelector('[data-scroll]')?.scrollTop ?? 0 : 0
      const id = again ? (document.activeElement as HTMLElement | null)?.dataset.id : undefined
      if (!back) before = document.activeElement
      keys?.abort()
      keys = new AbortController()
      back?.remove()
      kind = o.kind
      body.setAttribute('role', 'dialog')
      body.setAttribute('aria-modal', 'true')
      label(body, o.label)
      body.tabIndex = -1
      back = h(o.side ? 'div.fondo.lado' : 'div.fondo', {}, body)
      if (again) { back.style.animation = 'none'; body.style.animation = 'none' }
      host.append(back)
      changed()
      const list = body.querySelector('[data-scroll]')
      if (list) list.scrollTop = scroll
      const target = (id && body.querySelector<HTMLElement>(`[data-id="${id}"]:not(:disabled)`)) || body.querySelector<HTMLElement>('.btn.lleno') || body
      target.focus({ preventScroll: true })
      addEventListener('keydown', (e) => onKeydown(o, body, e), { signal: keys.signal, capture: true })
    },
  }
}
