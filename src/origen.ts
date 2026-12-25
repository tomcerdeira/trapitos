import type { EventName } from './events'

/** Each site: its web hosts and Android app, and its in-app browser. Instagram's can also name Facebook, so it goes first. */
const SITES: readonly (readonly [EventName, RegExp, RegExp?])[] = [
  ['de-x', /(^|\.)(t\.co|x\.com|twitter\.com)$|^com\.twitter\.android$/, /Twitter for |TwitterAndroid/],
  ['de-instagram', /(^|\.)instagram\.com$|^com\.instagram\.android$/, /Instagram/],
  ['de-tiktok', /(^|\.)tiktok\.com$|^com\.(zhiliaoapp\.musically|ss\.android\.ugc\.trill)$/, /musical_ly|BytedanceWebview/i],
  ['de-facebook', /(^|\.)(facebook|fb)\.com$|^com\.facebook\.(katana|lite)$/, /FBAN|FBAV/],
  ['de-whatsapp', /(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp(\.w4b)?$/],
  ['de-telegram', /(^|\.)(telegram\.org|t\.me)$|^org\.telegram\.messenger$/],
  ['de-reddit', /(^|\.)(reddit\.com|redd\.it)$|^com\.reddit\.frontpage$/],
  ['de-youtube', /(^|\.)(youtube\.com|youtu\.be)$|^com\.google\.android\.youtube$/],
  ['de-google', /(^|\.)google\.(com?\.)?[a-z]{2,3}$|^com\.google\.android\.googlequicksearchbox$/],
]
const OURS = /(^|\.)trapitos\.xyz$|^trapitos-ba\.vercel\.app$/

export function source(from: string, search: string, own: string, agent: string): EventName {
  if (new URLSearchParams(search).has('reto')) return 'de-reto'
  if (from && from !== own && !OURS.test(from)) return SITES.find(([, host]) => host.test(from))?.[0] ?? 'de-otro'
  return SITES.find(([, , app]) => app?.test(agent))?.[0] ?? 'de-directo'
}

/** Each page saves the host in its <head>, because the referrer is lost on the next page. */
export function origin(): EventName {
  let from = ''
  try { from = sessionStorage.getItem('trapitos-origen') ?? '' } catch (e) { console.warn('No se sabe de dónde viene', e) }
  return source(from, location.search, location.host, navigator.userAgent)
}
