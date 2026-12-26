import { readFileSync } from 'node:fs'

const SPANISH = [
  ['<html lang="en">', '<html lang="es">'],
  ['Trapitos: a free 3D browser game set in Buenos Aires', 'Trapitos: un juego 3D gratis en las calles de Buenos Aires'],
  ['You are a trapito in Buenos Aires. You have a rag, a street and eight barrios to win. A free 3D game in your browser.', 'Sos un trapito en Buenos Aires. Tenés un trapo, una calle y ocho barrios para ganar. Un juego 3D gratis, en tu navegador.'],
  ['You are a trapito in Buenos Aires. You wave a rag, guide drivers into a parking spot and ask for a tip. A free 3D game in your browser.', 'Sos un trapito en Buenos Aires. Revoleás el trapo, ayudás a estacionar y pedís una propina. Un juego 3D gratis, en tu navegador.'],
  ['A trapito waves his rag at a truck on a street in La Boca, Buenos Aires', 'Un trapito le hace señas con el trapo a un camión en una calle de La Boca, Buenos Aires'],
  ['rel="canonical" href="https://www.trapitos.xyz/"', 'rel="canonical" href="https://www.trapitos.xyz/es/"'],
  ['property="og:url" content="https://www.trapitos.xyz/"', 'property="og:url" content="https://www.trapitos.xyz/es/"'],
]

/** index.html holds both languages. Each page keeps one. */
function only(lang, html) {
  const page = html.replace(new RegExp(`<span lang="${lang === 'es' ? 'en' : 'es'}">.*?</span>`, 'gs'), '')
  if (lang === 'en') return page
  return SPANISH.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`index.html changed, so the Spanish page misses: ${from}`)
    return text.replaceAll(from, to)
  }, page)
}

/** The banner and dialog of Trapitos ONLINE, the same on both pages. */
const online = {
  name: 'online',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!-- online -->', () => readFileSync(new URL('./src/online/online.html', import.meta.url), 'utf8')) },
}

const languages = {
  name: 'languages',
  transformIndexHtml: { order: 'pre', handler: (html, { server, path, originalUrl }) => (server && path === '/index.html' ? only(originalUrl?.startsWith('/es') ? 'es' : 'en', html) : html) },
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html']
      const both = page.source
      page.source = only('en', both)
      this.emitFile({ type: 'asset', fileName: 'es/index.html', source: only('es', both) })
    },
  },
}

/** The landing page is at / and /es/, and the game at /play. */
export default {
  build: { rolldownOptions: { input: ['index.html', 'play/index.html'] } },
  plugins: [online, languages],
}
