import * as THREE from 'three'
import { type P3, type Pintura, pintura } from '../city/hitos/kit'
import { type BarrioId, CARS, type Save, barrioById, plata, priceFor, rankOf, seeded } from '../rules'
import { guirnalda, heladerita, toldo } from './chori'
import { cajon, mate } from './muebles'
import { Obra, lamina } from './obra'
import { ACERO, AMARILLO, BLANCO, CELESTE, CRUDO, HIERRO, MADERA, ROJO, VERDE } from './paleta'
import { letrero, marco, motas } from './pincel'

const COLORES: Record<BarrioId, string> = {
  boca: '#154da1', mataderos: '#287542', santelmo: '#913528', palermo: '#ac5296',
  nunez: '#df2429', recoleta: '#664491', madero: '#116870', obelisco: '#479aca',
}

export function cartel(total: number, here: BarrioId) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 224
  const g = c.getContext('2d')!
  const r = seeded(274)
  g.fillStyle = '#c89961'
  g.fillRect(0, 0, c.width, c.height)
  motas(g, r, c.width, c.height, 2900, ['#f2d7ad', '#74522d'], 0.24, 0.4, 2)
  g.fillStyle = COLORES[here]
  g.fillRect(0, 0, c.width, 126)
  marco(g, c.width, 126, 8, '#ffbc35', '#fff1bd')
  const rango = 'EL ' + rankOf(total).split(' ')[0].toUpperCase()
  letrero(g, rango, 384, 94, 85, 692, '#fff8da', '#ffbf45', '#822817')
  const precio = plata(priceFor(barrioById(here), CARS.sedan, 'tarifa'))
  const texto = 'AUTO ' + precio
  g.font = 'bold italic 77px "Comic Sans MS", cursive'
  g.fillStyle = '#272021'
  g.textAlign = 'center'
  const paso = Math.min(56, 700 / texto.length)
  for (let i = 0; i < texto.length; i++) {
    g.save()
    g.translate(384 + (i - (texto.length - 1) / 2) * paso, 200 + r() * 7)
    g.rotate((r() - 0.5) * 0.14)
    g.fillText(texto[i], 0, 0, paso)
    g.restore()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshStandardMaterial({ map })
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.48), material)
  cara.position.set(0, 1.82, 0.305)
  const dorso = cara.clone()
  dorso.rotation.y = Math.PI
  dorso.position.z = 0.255
  return { cara, dorso, dispose() { map.dispose(); material.dispose(); cara.geometry.dispose() } }
}

function lonas(o: Obra, raya: Pintura, respaldo: boolean) {
  const tira = (i: number, eje: readonly (readonly [number, number])[]) => {
    const filas = eje.map(([y, z], k) => [-0.5, 0, 0.5].map((q): P3 => { const x = (i + q) * 0.07; return [x, y - (k % (eje.length - 1) ? 0.016 * (1 - (x / 0.245) ** 2) : 0), z] }))
    const p = i % 2 ? BLANCO : raya
    o.pieza(lamina(filas), 'tela', p).pieza(lamina(filas.map((f) => f.map(([x, y, z]): P3 => [x, y - 0.003, z - 0.004])), true), 'tela', p)
  }
  for (const [y, z] of [[0.43, 0.21], [0.43, -0.21], ...(respaldo ? [[0.885, 0.258], [0.61, 0.112]] : [])]) o.cano([-0.245, y, z], [0.245, y, z], 0.011, ACERO, 'liso', 0.011, 7)
  for (let i = -3; i <= 3; i++) {
    tira(i, [[0.443, 0.214], [0.425, 0.1], [0.416, 0], [0.425, -0.1], [0.443, -0.214]])
    if (respaldo) tira(i, [[0.61, 0.098], [0.7, 0.152], [0.79, 0.202], [0.888, 0.245]])
  }
}

export function rincon({ total, owned }: Pick<Save, 'total' | 'owned'>) {
  const o = new Obra()
  const lujo = total >= 250_000
  for (const s of [-1, 1]) {
    o.cano([s * 0.23, 0, -0.21], [s * 0.23, 0.89, 0.26], 0.014, ACERO)
    o.cano([s * 0.245, 0, 0.21], [s * 0.245, 0.43, -0.21], 0.014, ACERO)
    o.cano([s * 0.225, 0.279, -0.063], [s * 0.262, 0.279, -0.063], 0.014, HIERRO, 'metal', 0.014, 8)
    o.cano([s * 0.77, 0, 0.23], [s * 0.77, 2.08, 0.23], 0.019, MADERA, 'madera')
  }
  lonas(o, lujo ? VERDE : CELESTE, total < 8_000_000)
  o.caja(1.66, 0.49, 0.045, 'carton', CRUDO, [0, 1.82, 0.28])
  owned.forEach((id, i) => {
    const x = (i - (owned.length - 1) / 2) * 0.19
    o.caja(0.158, 0.21, 0.012, 'tela', pintura(COLORES[id], 0.8), [x, 1.47, 0.28])
    o.caja(0.16, 0.044, 0.014, 'tela', id === 'boca' ? AMARILLO : BLANCO, [x, 1.48, 0.28, 0, 0, id === 'nunez' ? 0.52 : 0])
  })
  if (lujo) {
    heladerita(o, -0.53, 0, 0)
  } else {
    o.torno([[0, 0], [0.135, 0], [0.173, 0.31], [0.18, 0.32], [0.18, 0.34], [0.164, 0.34], [0.125, 0.01], [0, 0.01]], 20, 'liso', ROJO, [-0.52, 0, 0])
    o.curva([[-0.69, 0.28, 0], [-0.63, 0.12, -0.15], [-0.41, 0.12, -0.15], [-0.35, 0.28, 0]], 0.006, ACERO)
  }
  const alto = total >= 50_000 ? 0.25 : 0
  if (alto) o.en(0.54, alto, 0, 0, () => cajon(o, 0, 0, 0, 0, seeded(16), null), Math.PI)
  mate(o, 0.6, alto, 0)
  if (total >= 2_500_000) guirnalda(o, [-0.77, 2.31, 0.36], [0.77, 2.31, 0.36], 0.08, 9)
  if (total >= 8_000_000) {
    o.caja(0.56, 0.62, 0.12, 'tela', ROJO, [0, 0.76, 0.21, 0, 0.13], 0.05)
    for (const x of [-0.29, 0.29]) {
      o.cano([x, 0, -0.16], [x, 0.63, -0.16], 0.025, AMARILLO)
      o.caja(0.1, 0.08, 0.49, 'tela', ROJO, [x, 0.63, 0], 0.035)
    }
    for (const x of [-0.16, 0, 0.16]) o.bola(0.025, 'metal', AMARILLO, [x, 0.95, 0.165])
  }
  if (total >= 20_000_000) {
    o.caja(0.72, 0.11, 0.09, 'metal', AMARILLO, [0, 2.39, 0.23], 0.02)
    for (let i = -2; i <= 2; i++) {
      const h = 0.32 - Math.abs(i) * 0.05
      o.cano([i * 0.14, 2.43, 0.23], [i * 0.19, 2.43 + h, 0.23], 0.09, AMARILLO, 'metal', 0.012)
      o.bola(0.044, 'metal', i % 2 ? ROJO : CELESTE, [i * 0.19, 2.43 + h, 0.23])
    }
  }
  return o
}

export function refugio() {
  const o = new Obra()
  for (const x of [-0.77, 0.77]) {
    o.cano([x, 2.06, 0.23], [x, 2.32, 0.23], 0.019, MADERA, 'madera')
    o.cano([x, 2.32, 0.23], [x, 2.11, -0.74], 0.014, HIERRO)
    o.cano([x, 2.08, 0.23], [x, 2.2, -0.29], 0.012, HIERRO)
  }
  o.en(0, 0, 0, Math.PI, () => toldo(o, 1.8, 2.34, -0.32, 2.11, 0.75))
  return o
}
