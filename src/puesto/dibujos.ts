import type { Rng } from '../rules'
import type { NombreCelda } from './celdas'
import { type G, borde, flor, letrero, marco, motas, rayas, voluta } from './pincel'

type Dibujo = (g: G, w: number, h: number, r: Rng) => void
const TAU = Math.PI * 2
const fondo = (g: G, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(0, 0, w, h) }
const disco = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const texto = (g: G, s: string, x: number, y: number, fuente: string, c: string, lado: CanvasTextAlign = 'center') => { g.font = fuente; g.textAlign = lado; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x, y) }

const liso: Dibujo = (g, w, h, r) => { fondo(g, w, h, '#f2f0ec'); motas(g, r, w, h, 500, ['#cfc8bc', '#ffffff', '#b9b0a2'], 0.16, 2, 26); rayas(g, r, w, h, 90, ['#a89e90', '#ffffff'], 0.22, 34, 1, 0, 3) }
const pelo: Dibujo = (g, w, h, r) => { fondo(g, w, h, '#d9d4cc'); rayas(g, r, w, h, 9000, ['#a89f93', '#ffffff', '#efe9df', '#938a7e', '#c9c1b4'], 0.42, 8, 0.9, 0, 0.9) }
const pan: Dibujo = (g, w, h, r) => {
  const k = g.createLinearGradient(0, 0, 0, h)
  for (const [o, c] of [[0, '#8a4a17'], [0.3, '#c07a2e'], [0.5, '#dca55a'], [0.7, '#c07a2e'], [1, '#a5642a']] as const) k.addColorStop(o, c)
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  motas(g, r, w, h, 700, ['#7a3d10', '#efc98a', '#f7e3bd', '#9a5a20'], 0.35, 1, 12)
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) for (const [c, l] of [['#7c4214', 20], ['#f3dcae', 12]] as const) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(24 + i * 62, h * 0.36); g.quadraticCurveTo(48 + i * 62, h * 0.46, 56 + i * 62, h * 0.64); g.stroke() }
}
const tela: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#efece5')
  for (let i = 0; i < w; i += 4) { g.fillStyle = i % 8 ? 'rgba(90,80,70,.1)' : 'rgba(255,255,255,.25)'; g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2) }
  motas(g, r, w, h, 130, ['#8b7d68', '#ffffff'], 0.14, 6, 44)
}
const madera: Dibujo = (g, w, h, r) => {
  const tabla = h / 4
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(0, i * tabla); g.beginPath(); g.rect(0, 0, w, tabla); g.clip()
    fondo(g, w, tabla, ['#c9a273', '#b98f60', '#d1ad80', '#bf9768'][i])
    rayas(g, r, w, tabla, 420, ['#7c5633', '#e6cba2', '#94693f', '#5f3f24'], 0.4, 190, 1.7, 0, 0.012)
    for (let n = 0; n < 2; n++) { const [x, y] = [r() * w, 20 + r() * (tabla - 40)]; for (let q = 6; q > 0; q--) { g.strokeStyle = q % 2 ? 'rgba(70,40,20,.5)' : 'rgba(150,100,60,.5)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, q * 5, q * 2.6, 0, 0, TAU); g.stroke() } disco(g, x, y, 5, '#4a2d18') }
    motas(g, r, w, tabla, 60, ['#4a3522', '#8a6a4a'], 0.18, 3, 26)
    borde(g, w, tabla, '#3a2414', 0.75, 7)
    for (const x of [14, w - 14]) disco(g, x, tabla / 2, 4, '#3b3532')
    g.restore()
  }
}
const metal: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#eeeeea')
  motas(g, r, w, h, 260, ['#c9c9c2', '#ffffff', '#aaa79d'], 0.2, 3, 46)
  rayas(g, r, w, h, 330, ['#8b8b88', '#ffffff', '#6d6a66'], 0.4, 46, 1.2, 0, 3)
  for (let i = 0; i < 26; i++) { const [x, y, s] = [r() * w, r() < 0.7 ? (r() < 0.5 ? r() * 26 : h - r() * 26) : r() * h, 3 + r() * 11]; for (const [k, c] of [[1.5, 'rgba(140,72,30,.35)'], [1, '#7a3f1f'], [0.55, '#4b281a']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s * k, s * k * (0.5 + r() * 0.4), r() * 3, 0, TAU); g.fill() } if (r() < 0.6) { g.fillStyle = 'rgba(130,66,28,.3)'; g.fillRect(x - s * 0.3, y, s * 0.6, 20 + r() * 60) } }
  borde(g, w, h, '#6d4a35', 0.45, 16)
}
const hollin: Dibujo = (g, w, h, r) => {
  const k = g.createLinearGradient(0, 0, 0, h)
  for (const [o, c] of [[0, '#4a4541'], [0.35, '#6b5042'], [0.7, '#8a5638'], [1, '#5b4a40']] as const) k.addColorStop(o, c)
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  motas(g, r, w, h, 60, ['#2a2422', '#a3592c', '#3b322e'], 0.16, 30, 110)
  motas(g, r, w, h, 5200, ['#2a2422', '#a3592c', '#c4753c', '#3b322e', '#77706a'], 0.4, 0.8, 6)
  rayas(g, r, w, h, 260, ['#1d1917', '#b9693a', '#8f8a84'], 0.4, 70, 2, Math.PI / 2, 0.15)
  motas(g, r, w, h * 0.3, 70, ['#171311', '#0f0c0b'], 0.2, 20, 70)
}

const AMARILLO = '#f6cf4e'
const filete: Dibujo = (g, w, h, r) => {
  const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#0f3d66'); k.addColorStop(0.5, '#14558a'); k.addColorStop(1, '#0b2c4c')
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  for (const s of [1, -1] as const) {
    g.save(); g.translate(w / 2, h / 2); g.scale(s, 1)
    voluta(g, 250, -92, 42, -0.15, 1, '#e8a62a', '#d9442f'); voluta(g, 395, -112, 27, 0.4, 1, '#5fb36a', '#2f8a4c')
    voluta(g, 250, 96, 42, 0.15, -1, '#e8a62a', '#d9442f'); voluta(g, 395, 116, 27, -0.4, -1, '#5fb36a', '#2f8a4c')
    flor(g, 232, -96, 25, '#e35a6d'); flor(g, 232, 100, 25, '#f2efe4', '#d9442f'); flor(g, 446, 2, 23, '#e35a6d')
    voluta(g, 60, 132, 22, 0.1, -1, '#7ec5e8', '#e8a62a')
    g.restore()
  }
  letrero(g, 'El Chori', w / 2, h * 0.5, 158, 560, '#fff6d8', '#f1b93a', '#a8261c')
  letrero(g, 'DE LA CUADRA', w / 2, h * 0.735, 66, 470, '#ffffff', '#a9dcf2', '#0a2038')
  marco(g, w, h, 17, AMARILLO, '#ffffff')
  rayas(g, r, w, h, 70, ['#ffffff', '#0a1c2c'], 0.2, 40, 1, 0, 3)
  borde(g, w, h, '#0a0705', 0.4, 26)
}
const carro: Dibujo = (g, w, h, r) => {
  const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#9c1c1a'); k.addColorStop(0.5, '#c22a22'); k.addColorStop(1, '#7a1413')
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  for (const s of [1, -1] as const) {
    g.save(); g.translate(w / 2, h / 2); g.scale(s, 1)
    voluta(g, 92, -66, 25, 0, 1, '#f1b93a', '#3f9a5a'); voluta(g, 170, -76, 20, 0.2, 1, '#8fd0ec', '#f2efe4')
    voluta(g, 92, 70, 25, 0, -1, '#f1b93a', '#3f9a5a'); voluta(g, 170, 80, 20, -0.2, -1, '#8fd0ec', '#f2efe4')
    flor(g, 72, 76, 17, '#f2efe4', '#f1b93a'); flor(g, 262, -62, 17, '#f4a9b6'); flor(g, 262, 64, 17, '#f4a9b6')
    g.restore()
  }
  letrero(g, 'Choripán', w / 2, h * 0.615, 104, 480, '#fff6d8', '#f6c23c', '#163a63')
  marco(g, w, h, 13, AMARILLO, '#ffffff')
  borde(g, w, h, '#140504', 0.45, 20)
  rayas(g, r, w, h, 50, ['#ffffff', '#2a0606'], 0.2, 30, 1, 0, 3)
}
const panel: Dibujo = (g, w, h, r) => {
  const k = g.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.7); k.addColorStop(0, '#1d6a4b'); k.addColorStop(1, '#0a3324')
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.save(); g.translate(w / 2, h / 2); g.scale(sx, sy)
    voluta(g, 40, 118, 38, 0.15, 1, '#f1b93a', '#d9442f'); voluta(g, 118, 62, 30, 0.5, -1, '#8fd0ec', '#f2efe4')
    g.restore()
  }
  for (const [x, y, s, c] of [[0, 0, 62, '#e35a6d'], [0, -112, 26, '#f2efe4'], [0, 112, 26, '#f2efe4'], [-118, 0, 22, '#f4a9b6'], [118, 0, 22, '#f4a9b6']] as const) flor(g, w / 2 + x, h / 2 + y, s, c)
  marco(g, w, h, 18, AMARILLO, '#ffffff')
  borde(g, w, h, '#04110b', 0.5, 26)
  rayas(g, r, w, h, 40, ['#ffffff', '#04110b'], 0.2, 40, 1, 0, 3)
}
const cinta: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#f1ece2')
  g.fillStyle = '#c8241c'
  for (let x = -h; x < w + h; x += 256) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, 0); g.lineTo(x + 84, 0); g.lineTo(x + 44, h); g.fill() }
  for (let x = 92; x < w; x += 256) texto(g, 'PELIGRO', x + 74, h * 0.76, `900 ${h * 0.74}px "Archivo Variable", sans-serif`, '#c8241c')
  rayas(g, r, w, h, 60, ['#7a7468'], 0.25, 40, 1.4)
}
const cordon: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#dca51c')
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#dca51c' : '#e8e2d3'; g.fillRect((i * w) / 4, 0, w / 4, h) }
  motas(g, r, w, h, 260, ['#8a8378', '#9b9488', '#7a746a'], 0.85, 1, 13)
  motas(g, r, w, h, 160, ['#4a443c'], 0.25, 2, 30)
  borde(g, w, h, '#5b554b', 0.7, 9)
}
const reservado: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#d9b98a')
  rayas(g, r, w, h, 320, ['#a37f50', '#ecd3aa', '#8a683e'], 0.35, 130, 2, 0, 0.015)
  g.fillStyle = 'rgba(250,247,238,.93)'; g.fillRect(20, 20, w - 40, h - 40)
  rayas(g, r, w, h, 70, ['#d9b98a'], 0.7, 60, 3, 0, 0.05)
  const f = '900 %px "Archivo Variable", sans-serif'
  g.save(); g.translate(w / 2, 158); g.rotate(-0.018); g.scale(0.76, 1.3); texto(g, 'RESERVADO', 0, 0, f.replace('%', '86'), '#b3170f'); g.restore()
  g.save(); g.translate(w / 2, 238); g.rotate(0.012); texto(g, 'SE CUIDAN COCHES', 0, 0, f.replace('%', '39'), '#1c1a19'); g.restore()
  g.save(); g.translate(w / 2, 312); g.rotate(-0.008); texto(g, 'a voluntad, jefe', 0, 0, 'italic 700 45px "Archivo Variable", sans-serif', '#1b4c80'); g.restore()
  g.fillStyle = '#b3170f'; for (const [x, l] of [[150, 40], [214, 26], [338, 34]]) g.fillRect(x, 158, 5, l)
  motas(g, r, w, h, 70, ['#8a7557', '#5e4c36'], 0.2, 3, 30); borde(g, w, h, '#4a3520', 0.55, 18)
}

const rejilla: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#3b3c3e')
  for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? 7 : 0; x < w; x += 14) disco(g, x, y, 4.6, '#0a0a0b')
  motas(g, r, w, h, 120, ['#6c6a66', '#15100d'], 0.2, 4, 40)
}
const perilla = (g: G, x: number, y: number, r: number, a: number) => { disco(g, x + 2, y + 3, r * 1.12, 'rgba(0,0,0,.6)'); disco(g, x, y, r, '#c9ccd0'); disco(g, x, y, r * 0.78, '#8d9196'); g.strokeStyle = '#1a1a1c'; g.lineWidth = r * 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke() }
const dial = (g: G, x: number, y: number, w: number, h: number) => {
  g.fillStyle = '#121416'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#e9d9a4'; g.fillRect(x, y, w, h)
  g.fillStyle = '#1e1c18'; for (let i = 0; i <= 30; i++) g.fillRect(x + 6 + (i * (w - 12)) / 30, y + h * 0.5, 1.6, i % 5 ? h * 0.18 : h * 0.36)
  for (let i = 0; i < 6; i++) texto(g, String(88 + i * 4), x + 14 + (i * (w - 30)) / 5, y + h * 0.42, `700 ${h * 0.36}px "Archivo Variable", sans-serif`, '#1e1c18')
  g.fillStyle = '#d2281c'; g.fillRect(x + w * 0.63, y, 3, h)
}
const radio: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#cfc7b4')
  g.fillStyle = '#211f1c'; g.fillRect(14, 14, 226, h - 28)
  for (let x = 22; x < 236; x += 9) { g.fillStyle = '#b9ae96'; g.fillRect(x, 18, 4, h - 36) }
  dial(g, 262, 18, 176, 44); perilla(g, 476, 40, 20, -0.6); perilla(g, 476, 92, 16, 2)
  texto(g, 'Sonidera', 262, 104, 'italic 900 34px "Archivo Variable", sans-serif', '#8c1f17', 'left')
  motas(g, r, w, h, 60, ['#6b6253'], 0.25, 2, 18); borde(g, w, h, '#4b4437', 0.4, 8)
}
const casetera: Dibujo = (g, w, h, r) => {
  const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#aeb3b8'); k.addColorStop(0.5, '#d3d7da'); k.addColorStop(1, '#8b9095')
  g.fillStyle = k; g.fillRect(0, 0, w, h)
  dial(g, 208, 18, 224, 40)
  for (let i = 0; i < 10; i++) { g.fillStyle = '#17191b'; g.fillRect(212 + i * 22, 70, 14, 50); g.fillStyle = '#e8e8e6'; g.fillRect(210 + i * 22, 78 + ((i * 7) % 5) * 7, 18, 8) }
  g.fillStyle = '#17181a'; g.fillRect(206, 134, 228, 82); g.fillStyle = '#3c4247'; g.fillRect(222, 144, 196, 62); g.fillStyle = '#e8e2cf'; g.fillRect(250, 152, 140, 40)
  for (const x of [284, 356]) { disco(g, x, 172, 14, '#22252a'); disco(g, x, 172, 6, '#e8e8e6') }
  texto(g, 'CUMBIA VOL. 3', 320, 164, '800 11px "Archivo Variable", sans-serif', '#b3170f')
  for (let i = 0; i < 6; i++) { g.fillStyle = '#2b2e31'; g.fillRect(210 + i * 38, 222, 32, 22); g.fillStyle = '#cfd2d4'; g.fillRect(212 + i * 38, 223, 28, 13) }
  for (const x of [102, 538]) { disco(g, x, 128, 96, '#2a2c2f'); disco(g, x, 128, 88, '#0e0f10') }
  for (const x of [186, 454]) for (const y of [36, 90, 150, 206]) perilla(g, x, y, 11, y / 30)
  texto(g, 'TRUENO', 102, 22, 'italic 900 16px "Archivo Variable", sans-serif', '#b3170f')
  rayas(g, r, w, h, 70, ['#ffffff', '#55595e'], 0.3, 30, 1, 0, 3); borde(g, w, h, '#26282a', 0.5, 10)
}
const bocina: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#1c1d1f')
  const m = w / 2
  for (const [q, c] of [[126, '#5a5c60'], [118, '#17181a'], [112, '#2e2f32'], [100, '#121315'], [94, '#393a3d'], [48, '#242528']] as const) disco(g, m, m, q, c)
  for (let q = 92; q > 46; q -= 6) { g.strokeStyle = q % 12 ? '#2a2b2e' : '#48494d'; g.lineWidth = 2; g.beginPath(); g.arc(m, m, q, 0, TAU); g.stroke() }
  const k = g.createRadialGradient(m - 14, m - 16, 4, m, m, 44); k.addColorStop(0, '#a9adb3'); k.addColorStop(0.5, '#54575c'); k.addColorStop(1, '#1f2023')
  g.fillStyle = k; g.beginPath(); g.arc(m, m, 42, 0, TAU); g.fill()
  for (let i = 0; i < 8; i++) disco(g, m + Math.cos(i * 0.785) * 121, m + Math.sin(i * 0.785) * 121, 4, '#0a0a0a')
  motas(g, r, w, h, 60, ['#8a8278'], 0.2, 1, 10)
}
const consola: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#26282b')
  for (let i = 0; i < 9; i++) { for (let j = 0; j < 3; j++) perilla(g, 40 + i * 42, 30 + j * 38, 11, i * 1.7 + j); g.fillStyle = '#08090a'; g.fillRect(37 + i * 42, 142, 6, 92); g.fillStyle = i % 3 ? '#e4e4e0' : '#d2281c'; g.fillRect(28 + i * 42, 158 + ((i * 37) % 52), 24, 13) }
  for (let i = 0; i < 12; i++) { g.fillStyle = i < 7 ? '#46c354' : i < 10 ? '#e8c33a' : '#d9302a'; g.fillRect(436, 226 - i * 17, 24, 11); g.fillRect(468, 226 - i * 17, 24, 11) }
  motas(g, r, w, h, 50, ['#5a5650'], 0.2, 2, 20)
}

const chorizo: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#8f3d1f')
  motas(g, r, w, h, 700, ['#5f210f', '#b85a2d', '#d58449', '#74280f', '#e6b27a'], 0.45, 2, 15)
  g.lineCap = 'round'
  for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(26,10,5,.8)'; g.lineWidth = 9 + r() * 5; g.beginPath(); g.moveTo(-10 + i * 42, 0); g.lineTo(6 + i * 42, h); g.stroke() }
}
const etiqueta: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#f2ead2'); g.fillStyle = '#23683a'; g.fillRect(0, 0, w, 46); g.fillRect(0, h - 46, w, 46)
  for (const x of [w / 4, (w * 3) / 4]) { texto(g, 'Chimi', x, 122, 'italic 900 38px "Archivo Variable", sans-serif', '#a81e16'); texto(g, 'CASERO', x, 164, '800 25px "Archivo Variable", sans-serif', '#23683a'); texto(g, 'pica un poco', x, 192, 'italic 600 16px "Archivo Variable", sans-serif', '#2a2a28') }
  motas(g, r, w, h, 60, ['#8a5a22'], 0.3, 2, 16)
}
const cubierta: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#4a4846')
  for (let x = 0; x < w; x += 32) for (const s of [0, 1]) { g.fillStyle = '#1b1a1a'; g.save(); g.translate(x, s ? h / 2 : 0); g.transform(1, 0, s ? -0.25 : 0.25, 1, 0, 0); g.fillRect(4, 0, 9, h / 2); g.restore() }
  g.fillStyle = '#1b1a1a'; for (const y of [h * 0.27, h * 0.5, h * 0.73]) g.fillRect(0, y - 5, w, 9)
  motas(g, r, w, h, 260, ['#8a8378', '#2b2a29'], 0.25, 2, 24)
}
const carton: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#b98f5f')
  for (let x = 0; x < w; x += 9) { g.fillStyle = 'rgba(90,60,30,.12)'; g.fillRect(x, 0, 4, h) }
  motas(g, r, w, h, 160, ['#8b6740', '#d3ab78', '#6d4d2c'], 0.22, 4, 60)
  g.save(); g.translate(w / 2, h * 0.42); g.rotate(-0.06); texto(g, 'FRÁGIL', 0, 0, '900 92px "Archivo Variable", sans-serif', 'rgba(50,30,18,.75)'); texto(g, 'ESTE LADO ARRIBA', 0, 52, '700 32px "Archivo Variable", sans-serif', 'rgba(50,30,18,.7)'); g.restore()
  rayas(g, r, w, h, 24, ['#6d4d2c'], 0.5, 160, 2, 0.3, 1); borde(g, w, h, '#5a3c20', 0.5, 20)
}
const TIZA = '"Chalkboard SE", "Comic Sans MS", "Segoe Print", cursive'
const aMano = (g: G, r: Rng, s: string, x: number, y: number, alto: number, c: string, lado: -1 | 0 | 1 = 0) => {
  g.font = `700 ${alto}px ${TIZA}`
  g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
  let q = x - (g.measureText(s).width * (lado + 1)) / 2
  for (const l of s) {
    g.save(); g.translate(q, y + (r() - 0.5) * alto * 0.07); g.rotate((r() - 0.5) * 0.09)
    g.globalAlpha = 0.86 + r() * 0.14; g.fillText(l, 0, 0)
    g.restore()
    q += g.measureText(l).width
  }
}
const menu: Dibujo = (g, w, h, r) => {
  const pizarra = '#1f2624'
  fondo(g, w, h, pizarra); motas(g, r, w, h, 90, ['#5d6b66', '#0d1210'], 0.2, 10, 80); rayas(g, r, w, h, 70, ['#a9b5b0'], 0.1, 110, 9, 0.4, 0.4)
  aMano(g, r, 'Hoy hay', w / 2, 76, 58, '#f0cf6a')
  const trazo = (x0: number, y0: number, x1: number, c: string, l: number) => { g.strokeStyle = c; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 + 8 * (r() - 0.3), x1, y0 + 4 * (r() - 0.5)); g.stroke() }
  trazo(70, 97, w - 70, '#e08f80', 5)
  const filas = [['Choripán', '4.500'], ['Bondiola', '7.800'], ['Morcipán', '4.200'], ['Vacío', '8.900'], ['Provoleta', '5.600'], ['Coca o soda', '2.500']]
  filas.forEach(([a, b], i) => { const y = 156 + i * 50; aMano(g, r, a, 28, y, 33, '#efece0', -1); aMano(g, r, b, w - 26, y, 33, i === 1 ? '#f0cf6a' : '#efece0', 1); trazo(30, y + 14, w - 30, 'rgba(239,236,224,.3)', 1.5) })
  aMano(g, r, '¡El chimi es gratis!', w / 2, 480, 31, '#9ccfa8')
  motas(g, r, w, h, 2600, [pizarra], 0.75, 0.5, 1.6); rayas(g, r, w, h, 30, ['#dfe5e0'], 0.08, 60, 14, 0.2, 0.3)
}
const verdura: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#d9b98a'); rayas(g, r, w, h, 260, ['#a37f50', '#ecd3aa', '#8a683e'], 0.4, 150, 2, 0, 0.012)
  g.fillStyle = '#e8622a'; g.fillRect(40, 44, w - 80, h - 88); texto(g, 'La Porteña', w / 2, 134, 'italic 900 66px "Archivo Variable", sans-serif', '#fff3d8'); texto(g, 'FRUTAS Y VERDURAS', w / 2, 184, '800 34px "Archivo Variable", sans-serif', '#1f4a2b')
  motas(g, r, w, h, 180, ['#a37f50', '#c9a673'], 0.6, 1, 10); borde(g, w, h, '#4a3018', 0.6, 14)
}
const toldo: Dibujo = (g, w, h, r) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f3eee1' : '#b9251d'; g.fillRect((i * w) / 8, 0, w / 8 + 1, h) }
  for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(60,40,30,.07)'; g.fillRect(0, y, w, 2) }
  motas(g, r, w, h, 120, ['#6b5a48', '#ffffff'], 0.12, 8, 70); const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(40,25,18,.25)'); k.addColorStop(0.3, 'rgba(40,25,18,0)'); k.addColorStop(0.85, 'rgba(40,25,18,0)'); k.addColorStop(1, 'rgba(40,25,18,.35)'); g.fillStyle = k; g.fillRect(0, 0, w, h)
}
const mantel: Dibujo = (g, w, h, r) => {
  fondo(g, w, h, '#f4efe4'); g.fillStyle = 'rgba(178,32,26,.62)'
  for (let i = 0; i < 8; i++) { g.fillRect((i * w) / 8, 0, w / 16, h); g.fillRect(0, (i * h) / 8, w, h / 16) }
  for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(60,40,30,.09)'; g.fillRect(0, y, w, 2); g.fillRect(y, 0, 2, h) }
  motas(g, r, w, h, 40, ['#8a5a22', '#6b2a12'], 0.22, 3, 24)
}

export const DIBUJOS: Record<NombreCelda, Dibujo> = { liso, pelo, pan, tela, madera, metal, hollin, filete, cinta, cordon, reservado, radio, rejilla, menu, carro, casetera, bocina, chorizo, etiqueta, cubierta, carton, consola, verdura, toldo, mantel, panel }
