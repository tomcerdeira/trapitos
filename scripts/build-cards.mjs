/**
 * Share pages of the old parking challenge, /r/1 to /r/30. People already posted these links.
 * Each one has its own picture with the score, and sends people to /play/?reto=N.
 * Usage: node scripts/build-cards.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const SITE = 'https://trapitos-ba.vercel.app'
const OUT = fileURLToPath(new URL('../public/r/', import.meta.url))
const back = fileURLToPath(new URL('./card.jpg', import.meta.url))
mkdirSync(OUT, { recursive: true })
const logo = await sharp(fileURLToPath(new URL('../src/landing/logo.webp', import.meta.url))).resize(330).png().toBuffer()

const page = (cm) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${cm} cm from the kerb. Beat that. | Trapitos</title>
    <meta name="description" content="Park a car as close to the kerb as you can. Free, in your browser." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Trapitos" />
    <meta property="og:title" content="${cm} cm from the kerb. Beat that." />
    <meta property="og:description" content="Park a car as close to the kerb as you can. Free, in your browser." />
    <meta property="og:url" content="${SITE}/r/${cm}" />
    <meta property="og:image" content="${SITE}/r/${cm}.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <script>location.replace('/play/?reto=${cm}')</script>
    <style>body{background:#14121f;color:#f6eedd;font:18px system-ui;padding:40px}a{color:inherit}</style>
  </head>
  <body><a href="/play/?reto=${cm}">Trapitos: ${cm} cm. Beat that.</a></body>
</html>
`
const words = (cm) => Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#14121f" stop-opacity=".9"/><stop offset=".62" stop-color="#14121f" stop-opacity="0"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g font-family="'Helvetica Neue'" font-weight="900" font-stretch="condensed">
    <text x="50" y="452" font-size="330" fill="#ffc944" letter-spacing="-8">${cm}<tspan font-size="120" dx="22" letter-spacing="0">cm</tspan></text>
    <text x="56" y="560" font-size="76" fill="#fffaf0">Can you get closer?</text>
  </g>
</svg>`)

for (let cm = 1; cm <= 30; cm++) {
  writeFileSync(`${OUT}${cm}.html`, page(cm))
  await sharp(back).composite([{ input: words(cm) }, { input: logo, left: 50, top: 40 }]).jpeg({ quality: 78, mozjpeg: true }).toFile(`${OUT}${cm}.jpg`)
}
