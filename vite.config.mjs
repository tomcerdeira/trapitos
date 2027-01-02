import { readFileSync } from 'node:fs'
import { loadEnv } from 'vite'

const SPANISH = [
  ['<html lang="en">', '<html lang="es">'],
  ['Trapitos: a free 3D browser game set in Buenos Aires', 'Trapitos: un juego 3D gratis en las calles de Buenos Aires'],
  ['You are a trapito in Buenos Aires. You have a rag, a street and eight barrios to win. A free 3D game in your browser.', 'Sos un trapito en Buenos Aires. Tenés un trapo, una calle y ocho barrios para ganar. Un juego 3D gratis, en tu navegador.'],
  ['You are a trapito in Buenos Aires. You wave a rag, guide drivers into a parking spot and ask for a tip. A free 3D game in your browser.', 'Sos un trapito en Buenos Aires. Revoleás el trapo, ayudás a estacionar y pedís una propina. Un juego 3D gratis, en tu navegador.'],
  ['A trapito waves his rag at a truck on a street in La Boca, Buenos Aires', 'Un trapito le hace señas con el trapo a un camión en una calle de La Boca, Buenos Aires'],
]
const ENGLISH = [
  ['rel="canonical" href="https://www.trapitos.xyz/"', 'rel="canonical" href="https://www.trapitos.xyz/en/"'],
  ['property="og:url" content="https://www.trapitos.xyz/"', 'property="og:url" content="https://www.trapitos.xyz/en/"'],
]

function only(lang, html) {
  const page = html.replace(new RegExp(`<span lang="${lang === 'es' ? 'en' : 'es'}">.*?</span>`, 'gs'), '')
  return (lang === 'es' ? SPANISH : ENGLISH).reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`index.html changed, so the ${lang} page misses: ${from}`)
    return text.replaceAll(from, to)
  }, page)
}

/** online.html holds the mark of wants.html, so it goes first. */
const PARTS = [['<!-- online -->', './src/online/online.html'], ['<!-- wants -->', './src/online/wants.html'], ['<!-- film -->', './src/landing/film.html']]
const parts = (rooms) => ({
  name: 'parts',
  transformIndexHtml: { order: 'pre', handler: (html) => PARTS.reduce(
    (page, [mark, file]) => page.replace(mark, () => readFileSync(new URL(file, import.meta.url), 'utf8')),
    rooms ? html.replace('<body>', '<body class="rooms">') : html,
  ) },
})

const languages = {
  name: 'languages',
  transformIndexHtml: { order: 'pre', handler: (html, { server, path, originalUrl }) => (server && path === '/index.html' ? only(/^\/en(?![^/?])/.test(originalUrl) ? 'en' : 'es', html) : html) },
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html']
      const both = page.source
      page.source = only('es', both)
      this.emitFile({ type: 'asset', fileName: 'en/index.html', source: only('en', both) })
    },
  },
}

/** The small script and style of a page go inside its HTML: fewer requests. Before `languages`, which copies the page. */
const inline = {
  name: 'inline',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = Object.values(bundle).find((f) => f.fileName.endsWith('.html'))
      const put = (tag, file, html) => {
        const parts = page.source.split(tag)
        if (parts.length !== 2) throw new Error(`${page.fileName} has no single tag for ${file}`)
        page.source = parts.join(html)
        delete bundle[file]
      }
      const entry = Object.values(bundle).find((f) => f.isEntry)
      if (entry.imports.length || Object.values(bundle).some((f) => f.imports?.includes(entry.fileName))) throw new Error(`${entry.fileName} shares code with another file, so it cannot go inside the page`)
      const code = entry.dynamicImports.reduce((text, file) => text.replaceAll(`./${file.split('/').pop()}`, `/${file}`), entry.code)
      put(`<script type="module" crossorigin src="/${entry.fileName}"></script>`, entry.fileName, `<script type="module">${code.replaceAll('</script', '<\\/script')}</script>`)
      for (const file of entry.viteMetadata.importedCss) put(`<link rel="stylesheet" crossorigin href="/${file}">`, file, `<style>${bundle[file].source}</style>`)
    },
  },
}

/** Pictures and fonts in cdn.json come from jsDelivr: fewer requests for our server, which keeps a copy as the backup. */
const cdn = {
  name: 'cdn',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const { commit, files } = JSON.parse(readFileSync(new URL('./cdn.json', import.meta.url), 'utf8'))
      const far = `https://cdn.jsdelivr.net/gh/tomcerdeira/trapitos@${commit}/`
      const move = (text) => files.reduce((all, f) => f.endsWith('.woff2')
        ? all.replace(new RegExp(`url\\(/assets/${f}\\)(\\s*format\\([^)]*\\))`, 'g'), (home, format) => `url(${far}${f})${format},${home}`)
        : all.replaceAll(`/assets/${f}`, far + f), text)
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk') file.code = move(file.code)
        else if (/\.(html|css)$/.test(file.fileName)) file.source = move(String(file.source))
        if (!file.fileName.endsWith('.html')) continue
        const backup = `addEventListener('error',({target:i})=>{if(i.tagName==='IMG'&&i.src.startsWith('${far}'))i.src=i.src.replace('${far}','/assets/')},true)`
        file.source = file.source.replace('<head>', () => `<head><link rel="preconnect" href="${far}"><link rel="preconnect" href="${far}" crossorigin><script>${backup}</script>`)
      }
    },
  },
}

const PAGES = { play: 'play/index.html', online: 'online.html', legal: 'legal.html' }

/** One build per page (see package.json), so the pages share no script. */
export default ({ command, mode }) => {
  const page = PAGES[mode]
  const rooms = command === 'serve' || !!loadEnv(mode, process.cwd(), 'VITE_ROOM_URL').VITE_ROOM_URL
  const input = command === 'serve' ? ['index.html', ...Object.values(PAGES)] : page ?? 'index.html'
  return {
    build: { emptyOutDir: !page, rolldownOptions: { input } },
    plugins: [parts(rooms), inline, cdn, ...(page ? [] : [languages])],
  }
}
