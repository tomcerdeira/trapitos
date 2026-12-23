import * as THREE from 'three'
import { type Rng, pick, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { cornisa, lados } from './fachada'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { BALDOSA, HIERRO, vidrio } from './paleta'
import { type Rubro, LAMPARA, TIZA, TOLDOS, VERDE, anchoCartel, cartel, colgante, cortina, cuarto, farolMuro, local, medioDisco, mercaderia, mesaCafe, persona, toldo } from './santelmoCalle'
import type { Hito } from './sitios'

const CREMA = pintura('#fbecd0', 1)
const SILLAR = pintura('#fff6df', 1)
const MOLDURA = pintura('#ecd9bd', 0.95)
const JUNTA = pintura('#b9a68a', 1)
const [CREMA_L, MOLDURA_L] = ['#d9ccb3', '#cdbca3'].map((c) => pintura(c, 1))
const HUECO_L = pintura('#4a4338', 0.8, 0, '#ffbf7c', 0.26)
const CHAPA = pintura('#8f9594', 0.6, 0.35)
const CHAPA_OSCURA = pintura('#5d6463', 0.7, 0.3)
const ADENTRO = pintura('#a9b0ae', 0.9)
const HIERRO_GRIS = pintura('#59666a', 0.6, 0.4)
const CLARABOYA = pintura('#7d9296', 0.16, 0.15, '#ffc98a', 0.35)
const LUZ_FONDO = pintura('#f4f3ea', 0.9, 0, '#ffd9a4', 0.5)
const MOSAICO = pintura('#8f8574', 0.6)
const PENUMBRA = pintura('#4c4a44', 0.95)
const NEGRO = pintura('#1b1d1c', 0.8)
const AZOTEA = pintura('#8d8478', 1)
const CASAS = ['#d9c49a', '#c98f74', '#e6dcc6', '#b9c0a6', '#d6a96a', '#cfd0cb', '#a9b7bd', '#c7a58c'].map((c) => pintura(c, 1))
const CASAS_L = CASAS.map((p) => ({ ...p, c: p.c.clone().multiplyScalar(0.74) }))
const TOLDITOS = ['#2f6a4a', '#8c2f28', '#27508f', '#7fa03a', '#c98a2a'].map((c) => pintura(c, 0.9))

const [MURO, CORNISA, ANCHO] = [5.6, 6.8, 5]
const [CHAFLAN, LARGO] = [5, 26]

/** Quad that always faces `d`, whatever the order of its corners. */
function hacia(k: Kit, key: 'liso' | 'chapa' | 'concrete', a: P3, b: P3, c: P3, d: P3, p: Pintura, n: P3): void {
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]]
  const e = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]
  if (e > 0) k.quad(key, a, b, c, d, p)
  else k.quad(key, b, a, d, c, p)
}

// ---------- Street front ----------
function pilar(k: Kit, x: number, w: number, y1 = MURO): void {
  const n = Math.round((y1 - 1.3) / 0.43)
  k.tramo('concrete', x - w / 2 + 0.02, x + w / 2 - 0.02, 0.1, y1, -0.3, 0.06, JUNTA, 'XxZ').tramo('concrete', x - w / 2 - 0.02, x + w / 2 + 0.02, 0.1, 1.28, -0.3, 0.14, VERDE, 'XxZY')
  for (let i = 0; i < n; i++) { const h = (y1 - 1.3) / n; k.tramo('concrete', x - w / 2, x + w / 2, 1.3 + i * h + 0.025, 1.3 + (i + 1) * h - 0.025, -0.3, 0.12, SILLAR, 'XxZYy') }
}
function cornisamento(k: Kit, x0: number, x1: number): void {
  k.tramo('concrete', x0, x1, MURO, 5.74, -0.35, 0.16, MOLDURA, 'XxZYy').tramo('concrete', x0, x1, 5.74, 6.3, -0.35, 0.06, CREMA, 'XxZ')
  cornisa(k, x0, x1, 6.28, 0, 0.42, CORNISA - 6.28, MOLDURA, 'concrete')
  k.tramo('concrete', x0, x1, CORNISA, 7.5, -0.5, -0.05, CREMA, 'XxZz').tramo('concrete', x0, x1, 7.5, 7.64, -0.56, 0.04, MOLDURA)
}
type Vano = Rubro | 'cerrado' | 'rombo'
/** Arched bay: shop below, iron fan or blind panel above. */
function vano(k: Kit, rng: Rng, x: number, w: number, tipo: Vano, con: { toldo?: number; gente?: boolean; leve?: boolean } = {}): void {
  const a = w / 2 - 0.62
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, MURO - 0.1], [-w / 2, MURO - 0.1]].map(([p, q]) => new THREE.Vector2(p, q)))
  s.holes.push(new THREE.Path().moveTo(-a, 0.01).lineTo(-a, 4.05).absellipse(0, 4.05, a, 1.1, Math.PI, 0, true).lineTo(a, 0.01).closePath() as THREE.Path)
  k.recorte('concrete', s, 0.35, x, 0.1, -0.35, CREMA, 7)
  k.en(x, 0.2, -0.36, 0, () => {
    const ciego = tipo === 'rombo'
    k.tramo('liso', -a, a, 3.35, 3.95, -0.1, -0.02, ciego ? CREMA : vidrio(rng, 0.9), 'Z')
    medioDisco(k, 0, 3.94, -0.02, a, 1.1, ciego ? CREMA : vidrio(rng, 0.9))
    if (ciego) k.con(k.giro(0, 4.3, 0, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)), () => k.caja('liso', 0, 0, 0.02, 0.36, 0.36, 0.05, NEGRO, 'Z').caja('liso', 0, 0, 0.005, 0.5, 0.5, 0.05, MOLDURA, 'Z'))
    else {
      for (let i = 1; i < 8; i++) { const t = (i / 8) * Math.PI; k.barra('liso', V(Math.cos(t) * 0.35, 3.94 + Math.sin(t) * 0.3, 0.02), V(Math.cos(t) * a, 3.94 + Math.sin(t) * 1.1, 0.02), 0.04, VERDE) }
      k.tramo('liso', -a, a, 3.9, 3.98, -0.02, 0.05, VERDE, 'ZYy')
      for (let i = 1; i < 4; i++) k.caja('liso', -a + (a * i) / 2, 3.62, 0, 0.05, 0.56, 0.05, VERDE, 'XxZ')
    }
    k.tramo('liso', -a, a, 3.25, 3.37, -0.1, 0.08, VERDE)
    if (tipo === 'cerrado' || ciego) cortina(k, a * 2, 0, 3.25)
    else local(k, rng, tipo, a * 2, 3.25, con.gente, con.leve)
  })
  if (con.toldo !== undefined) k.en(x, 0, 0, 0, () => toldo(k, a * 2 + 0.3, 3.62, 0.02, 1.2, TOLDOS[con.toldo!]))
}
function columna(k: Kit, x: number, z: number): void {
  k.torno('concrete', [[0.36, 0], [0.36, 0.16], [0.31, 0.2], [0.31, 1.15]], x, 0.15, z, VERDE, 14).torno('concrete', [[0.31, 1.15], [0.305, 2.4], [0.26, 5.08], [0.3, 5.12], [0.3, 5.18], [0.26, 5.2], [0.26, 5.28], [0.37, 5.36]], x, 0.15, z, SILLAR, 14)
  k.caja('concrete', x, 5.555, z, 0.8, 0.1, 0.8, MOLDURA)
}
/** Iron gate: fixed sides, open leaves, solid below and spear tips above. */
function reja(k: Kit, a: number, z: number): void {
  const barras = (x0: number, x1: number, y0: number, y1: number) => { const n = Math.round((x1 - x0) / 0.15); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.caja('liso', x, (y0 + y1) / 2, 0, 0.028, y1 - y0, 0.028, VERDE, 'XxZz').barra('liso', V(x, y1, 0), V(x, y1 + 0.17, 0), 0.05, VERDE, 0.02) } }
  k.en(0, 0.2, z, 0, () => {
    k.tramo('liso', -a, a, 2.62, 2.7, -0.04, 0.04, VERDE).tramo('liso', -a, a, 3.02, 3.07, -0.03, 0.03, VERDE)
    barras(-a, a, 2.7, 3.12)
    for (const s of [-1, 1]) {
      const [p, q] = [Math.min(s * a, s * 1.35), Math.max(s * a, s * 1.35)]
      k.tramo('liso', p, q, 0.05, 1.75, -0.02, 0.02, VERDE, 'Zz'); barras(p, q, 1.75, 2.62)
      for (const x of [p, q]) k.caja('liso', x, 1.4, 0, 0.07, 2.8, 0.07, VERDE)
      for (const y of [1.05, 1.2, 1.75]) k.tramo('liso', p, q, y, y + 0.05, -0.04, 0.04, VERDE)
      k.con(k.giro(s * 1.35, 0, 0, s * 1.35, 0), () => { k.tramo('liso', s > 0 ? -1.3 : 0, s > 0 ? 0 : 1.3, 0.05, 1.75, -0.02, 0.02, VERDE, 'Zz'); barras(s > 0 ? -1.3 : 0, s > 0 ? 0 : 1.3, 1.75, 2.5); k.tramo('liso', s > 0 ? -1.3 : 0, s > 0 ? 0 : 1.3, 1.73, 1.8, -0.04, 0.04, VERDE) })
    }
  })
}
const [LUZ, ARRANQUE, REMATE] = [2.35, 7.15, 10.1]
/** Portal of one arch over Tuscan columns, with the name on the attic. */
function* portada(k: Kit, fino: boolean): Generator<void> {
  const [key, claro, borde] = fino ? ['concrete', CREMA, MOLDURA] as const : ['liso', CREMA_L, MOLDURA_L] as const
  const s = new THREE.Shape().moveTo(ANCHO, 0).lineTo(ANCHO, REMATE - 6.9).lineTo(-ANCHO, REMATE - 6.9).lineTo(-ANCHO, 0).lineTo(-LUZ, 0).lineTo(-LUZ, ARRANQUE - 6.9).absarc(0, ARRANQUE - 6.9, LUZ, Math.PI, 0, true).lineTo(LUZ, 0).closePath() as THREE.Shape
  k.recorte(key, s, 0.5, 0, 6.9, -0.35, claro, fino ? 12 : 5)
  k.tramo(key, -ANCHO, ANCHO, REMATE, REMATE + 0.75, -6.5, 0.15, borde, 'XxZz')
  for (const e of [-1, 1]) {
    const [p, q] = [Math.min(e * 3.05, e * ANCHO), Math.max(e * 3.05, e * ANCHO)]
    if (!fino) k.tramo('liso', p, q, 0.1, 6.9, -6.5, 0.05, CREMA_L, 'XxZ').tramo('liso', p, q, 0.1, 1.3, -6.5, 0.08, VERDE, 'XxZ')
    k.tramo(key, Math.min(e * LUZ, e * ANCHO), Math.max(e * LUZ, e * ANCHO), MURO, 6.9, -6.5, 0.15, claro, 'XxZy')
    k.tramo(key, Math.min(e * ANCHO, e * 4.6), Math.max(e * ANCHO, e * 4.6), 6.9, REMATE, -6.5, -0.3, claro, e > 0 ? 'Xz' : 'xz')
  }
  k.tramo(key, -3.6, 3.6, REMATE + 0.75, REMATE + 2.05, -0.5, 0.42, claro).tramo(key, -3.75, 3.75, REMATE + 2.05, REMATE + 2.24, -0.6, 0.56, borde)
  k.quad('liso', [-ANCHO, REMATE + 0.75, 0.15], [ANCHO, REMATE + 0.75, 0.15], [ANCHO, REMATE + 0.75, -6.5], [-ANCHO, REMATE + 0.75, -6.5], AZOTEA)
  if (!fino) { k.quad('liso', [-3, 0.2, -1], [3, 0.2, -1], [3, 9.6, -1], [-3, 9.6, -1], PENUMBRA); return }
  yield
  for (const e of [-1, 1]) {
    pilar(k, e * 4.05, 1.9)
    columna(k, e * 2.7, -0.05); columna(k, e * 2.7, -5.6)
    k.tramo('concrete', Math.min(e * 3.05, e * 3.2), Math.max(e * 3.05, e * 3.2), 0.1, MURO, -6.5, -0.4, SILLAR, 'Xx').tramo('concrete', Math.min(e * 3, e * 3.2), Math.max(e * 3, e * 3.2), 0.1, 1.28, -6.5, -0.4, VERDE, 'XxZ')
    for (const [y, h, v] of [[MURO, 0.14, 0.1], [6.35, 0.16, 0.14], [6.51, 0.2, 0.3], [6.71, 0.19, 0.42]] as const) k.tramo('concrete', Math.min(e * (LUZ - v * 0.6), e * (ANCHO + v)), Math.max(e * (LUZ - v * 0.6), e * (ANCHO + v)), y, y + h, -6.5, 0.15 + v, MOLDURA)
    k.caja('concrete', e * 4.4, 8.45, 0.17, 0.86, 2.7, 0.06, MOLDURA, 'XxZYy').caja('concrete', e * 4.4, 8.45, 0.19, 0.66, 2.5, 0.06, CREMA, 'Z')
    const t = [[e * 3.62, REMATE - 0.3], [e * 1.35, REMATE - 0.3], [e * 3.62, ARRANQUE + 1.1]] as const
    t.forEach((q, i) => { const r = t[(i + 1) % 3]; k.barra('concrete', V(q[0], q[1], 0.17), V(r[0], r[1], 0.17), 0.09, MOLDURA, 0.09) })
    farolMuro(k, e * 3.75, 2.9, 0.15)
  }
  yield
  for (let i = 0; i < 16; i++) {
    const [t, u] = [(i / 16) * Math.PI, ((i + 1) / 16) * Math.PI]
    const at = (g: number, r: number, z: number): P3 => [Math.cos(g) * r, ARRANQUE + Math.sin(g) * r, z]
    k.quad('concrete', at(t, LUZ, 0.24), at(t, LUZ + 0.42, 0.24), at(u, LUZ + 0.42, 0.24), at(u, LUZ, 0.24), MOLDURA).quad('concrete', at(t, LUZ + 0.12, 0.28), at(t, LUZ + 0.3, 0.28), at(u, LUZ + 0.3, 0.28), at(u, LUZ + 0.12, 0.28), SILLAR)
    hacia(k, 'concrete', at(t, LUZ, 0.24), at(u, LUZ, 0.24), at(u, LUZ, -6.5), at(t, LUZ, -6.5), CREMA, [-Math.cos(t), -Math.sin(t), 0])
  }
  k.caja('concrete', 0, ARRANQUE + LUZ + 0.28, 0.26, 0.5, 0.74, 0.3, MOLDURA)
  for (let i = 0; i < 40; i++) k.caja('liso', -4.9 + i * 0.2513, REMATE + 0.12, 0.21, 0.13, 0.17, 0.14, CREMA, 'XxZy')
  cornisa(k, -ANCHO, ANCHO, REMATE + 0.24, 0.1, 0.6, 0.55, MOLDURA, 'concrete')
  cartel(k, 'MERCADO SN TELMO', 0, REMATE + 1.18, 0.43, 0.49, pintura('#4f6572', 0.8), 1.15)
  reja(k, LUZ + 0.1, -0.75)
  yield
}
const BAZAR: readonly [Vano, number?, boolean?][] = [['verdura', 0, true], ['antiguo'], ['cafe', undefined, true], ['vinos', 2], ['rombo'], ['antiguo'], ['fiambre', 3], ['libros'], ['verdura', 1]]
const CORTO: readonly [Vano, number?, boolean?][] = [['antiguo'], ['flores', 2], ['cafe'], ['cerrado']]
/** Whole front of one street: `e` says on which side the corner is. */
function* frente(k: Kit, rng: Rng, largo: number, e: number, fino: boolean): Generator<void> {
  for (const [desde, hasta, lista, d] of [[ANCHO, largo / 2 - CHAFLAN, BAZAR, e], [ANCHO, LARGO, CORTO, -e]] as const) {
    const w = (hasta - desde) / lista.length
    const [x0, x1] = [Math.min(d * desde, d * hasta), Math.max(d * desde, d * hasta)]
    if (!fino) {
      k.tramo('liso', x0, x1, 0.1, 7.6, -3, 0, CREMA_L, 'XxZY').tramo('liso', x0, x1, 6.3, CORNISA, 0, 0.35, MOLDURA_L).tramo('liso', x0, x1, 0.1, 1.3, 0, 0.03, VERDE, 'ZY')
      lista.forEach(([, t], i) => { const x = d * (desde + w * (i + 0.5)); k.tramo('liso', x - w / 2 + 0.62, x + w / 2 - 0.62, 0.2, 3.3, 0, 0.05, HUECO_L, 'Z').tramo('liso', x - w / 2 + 0.62, x + w / 2 - 0.62, 3.3, 4.15, 0, 0.05, VERDE, 'Z'); medioDisco(k, x, 4.15, 0.05, w / 2 - 0.62, 1.1, CHAPA_OSCURA, 6); if (t !== undefined) k.quad('liso', [x - 2, 2.8, 1.2], [x + 2, 2.8, 1.2], [x + 2, 3.6, 0.05], [x - 2, 3.6, 0.05], TOLDOS[t]) })
      continue
    }
    for (const [i, [tipo, t, g]] of lista.entries()) {
      vano(k, rng, d * (desde + w * (i + 0.5)), w, tipo, { toldo: t, gente: g && e > 0, leve: e < 0 })
      yield
      pilar(k, d * (desde + w * (i + 1)) - (i === lista.length - 1 ? d * 0.5 : 0), 1)
      yield
    }
    cornisamento(k, x0, x1)
    yield
  }
}
/** Chamfered corner with two columns, steps and the date. */
function esquina(k: Kit, w: number, fino: boolean): void {
  const key = fino ? 'concrete' : 'liso'
  k.tramo(key, -w / 2, w / 2, MURO, 8.1, -3, 0.12, fino ? CREMA : CREMA_L, 'XxZzYy').tramo(key, -w / 2 - 0.2, w / 2 + 0.2, 8.1, 8.35, -3.2, 0.32, fino ? MOLDURA : MOLDURA_L)
  if (!fino) { k.tramo('liso', -w / 2, w / 2, 0.1, MURO, -3, 0, CREMA_L, 'XxZ').tramo('liso', -w / 2, w / 2, 0.1, 1.3, 0, 0.03, VERDE, 'Z').tramo('liso', -1.7, 1.7, 0.2, 5.4, 0, 0.05, HUECO_L, 'Z'); return }
  cornisa(k, -w / 2, w / 2, 6.28, 0.1, 0.45, CORNISA - 6.28, MOLDURA, 'concrete')
  k.tramo('concrete', -w / 2, w / 2, MURO, 5.74, -0.3, 0.22, MOLDURA).tramo('concrete', -w / 2 + 0.3, w / 2 - 0.3, 7.15, 7.9, 0.12, 0.17, SILLAR, 'XxZYy')
  cartel(k, 'MERCADO SAN TELMO 1897', 0, 5.86, 0.13, 0.3, TIZA, 1.1)
  for (const s of [-1, 1]) { pilar(k, s * (w / 2 - 0.62), 1.24); columna(k, s * 1.95, -0.1) }
  k.en(0, 0.2, -0.5, 0, () => {
    cuarto(k, 3.5, 5.2, 5, CREMA, MOSAICO)
    for (let i = 0; i < 3; i++) k.tramo('concrete', -1.6, 1.6, i * 0.16, (i + 1) * 0.16, -5, 0.1 - i * 0.3, SILLAR, 'ZY')
    k.tramo('liso', -1.72, 1.72, 4, 4.08, -0.05, 0.05, VERDE)
    for (let i = 0; i <= 22; i++) k.caja('liso', -1.7 + i * 0.1545, 4.35, 0, 0.026, 0.7, 0.026, VERDE, 'XxZz')
    k.en(0, 0.48, -2.4, 0, () => mercaderia(k, seeded(3), 'verdura', 3.2, 3))
    colgante(k, 0, 5.2, -1.4, 3.6, 0.28)
  })
}

// ---------- Hall ----------
const [MEDIO, IMPOSTA, FLECHA] = [5, 7.6, 3.5]
const curva = (t: number, d = 0): P2 => [Math.cos(t) * (MEDIO - d), IMPOSTA + Math.sin(t) * (FLECHA - d)]
/** Vault of sheet metal with a glass strip, along -z. */
function boveda(k: Kit, z0: number, z1: number, fino: boolean): void {
  const n = fino ? 12 : 6
  for (let i = 0; i < n; i++) {
    const [t, u] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI]
    const m = (t + u) / 2
    const vidriada = Math.abs(m - Math.PI / 2) < Math.PI * 0.18
    const [a, b] = [curva(t), curva(u)]
    hacia(k, fino && !vidriada ? 'chapa' : 'liso', [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], vidriada ? CLARABOYA : CHAPA, [Math.cos(m), Math.sin(m), 0])
    if (fino && !vidriada) { const [c, d] = [curva(t, 0.05), curva(u, 0.05)]; hacia(k, 'liso', [c[0], c[1], z0], [d[0], d[1], z0], [d[0], d[1], z1], [c[0], c[1], z1], ADENTRO, [-Math.cos(m), -Math.sin(m), 0]) }
  }
  for (const s of [-1, 1]) hacia(k, 'liso', [s * MEDIO, 6.7, z0], [s * MEDIO, IMPOSTA, z0], [s * MEDIO, IMPOSTA, z1], [s * MEDIO, 6.7, z1], CLARABOYA, [s, 0, 0])
}
/** Lattice arch on two iron columns. */
function portico(k: Kit, z: number): void {
  const n = 10
  for (let i = 0; i < n; i++) {
    const [t, u] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI]
    const p = (g: number, d: number) => { const q = curva(g, d); return V(q[0], q[1], z) }
    k.barra('liso', p(t, 0.12), p(u, 0.12), 0.09, HIERRO_GRIS).barra('liso', p(t, 0.62), p(u, 0.62), 0.07, HIERRO_GRIS).barra('liso', p(t, i % 2 ? 0.12 : 0.62), p(u, i % 2 ? 0.62 : 0.12), 0.045, HIERRO_GRIS)
  }
  for (const s of [-1, 1]) {
    k.caja('liso', s * (MEDIO - 0.12), 3.9, z, 0.2, 7.4, 0.2, HIERRO_GRIS, 'XxZz').caja('liso', s * (MEDIO - 0.12), 0.55, z, 0.36, 0.7, 0.36, HIERRO_GRIS)
    k.barra('liso', V(s * (MEDIO - 0.2), 5.6, z), V(s * (MEDIO - 1), 8.1, z), 0.06, HIERRO_GRIS)
  }
}
const PUESTOS: readonly Rubro[] = ['verdura', 'fiambre', 'antiguo', 'cafe', 'vinos', 'antiguo', 'flores', 'libros']
function puesto(k: Kit, rng: Rng, s: number, z: number, tipo: Rubro, nombre: string, w = 3.8): void {
  k.en(s * (MEDIO + 0.1), 0.2, z, (-s * Math.PI) / 2, () => {
    cuarto(k, w, 2.7, 2.5, pick(rng, [PENUMBRA, ADENTRO, CREMA]))
    mercaderia(k, rng, tipo, w, 2.7, false, true)
    const p = pick(rng, TOLDITOS)
    k.tramo('liso', -w / 2, w / 2, 2.7, 3.45, -2.5, 0.12, p, 'XxZY')
    cartel(k, nombre, 0, 2.88, 0.13, Math.min(0.36, (0.36 * (w - 0.4)) / anchoCartel(nombre, 0.36)))
    k.quad('liso', [-w / 2, 2.35, 0.75], [w / 2, 2.35, 0.75], [w / 2, 2.72, 0.12], [-w / 2, 2.72, 0.12], p)
    for (const q of [-1, 1]) k.caja('liso', q * (w / 2), 1.35, 0, 0.12, 2.7, 0.12, VERDE, 'XxZz')
  })
}
/** One arm of the cross, seen from its street gate along -z. */
function* brazo(k: Kit, rng: Rng, centro: number, fondo: number, gente: boolean): Generator<void> {
  const cruce = 10
  k.quad('liso', [-9, 0.2, -6.5], [9, 0.2, -6.5], [9, 0.2, -fondo], [-9, 0.2, -fondo], MOSAICO)
  for (let z = -8; z > -fondo; z -= 2) k.quad('liso', [-9, 0.205, z], [9, 0.205, z], [9, 0.205, z - 0.03], [-9, 0.205, z - 0.03], PENUMBRA)
  for (const [z0, z1] of [[-6.4, -centro + cruce], [-centro - cruce, -fondo]]) {
    boveda(k, z0, z1, true)
    for (const s of [-1, 1]) {
      hacia(k, 'liso', [s * 7.8, 0.2, z0], [s * 7.8, 6.7, z0], [s * 7.8, 6.7, z1], [s * 7.8, 0.2, z1], PENUMBRA, [-s, 0, 0]); hacia(k, 'liso', [s * MEDIO, 6.6, z0], [s * 7.8, 6.6, z0], [s * 7.8, 6.6, z1], [s * MEDIO, 6.6, z1], ADENTRO, [0, -1, 0])
      k.tramo('liso', s * MEDIO - 0.1, s * MEDIO + 0.1, 6.45, 6.7, z1, z0, HIERRO_GRIS)
    }
    yield
    const n = Math.round((z0 - z1) / (gente ? 5 : 7.5))
    for (let i = 0; i <= n; i++) { portico(k, z0 + ((z1 - z0) * i) / n - (i ? 0 : 0.3)); if (i % 2) yield }
  }
  yield
  let i = 0
  for (let z = -10; z > -centro + cruce + 1; z -= 5.2) for (const s of [-1, 1]) {
    if (z < -22 && !gente) break
    const tipo = PUESTOS[(i * 3 + (s > 0 ? 1 : 0)) % PUESTOS.length]
    puesto(k, rng, s, z, tipo, { verdura: 'FRUTAS', fiambre: 'QUESOS', antiguo: 'ANTIGUEDADES', cafe: 'EMPANADAS', vinos: 'VINOS', flores: 'FLORES', libros: 'LIBROS' }[tipo])
    i++
    yield
  }
  for (let z = -9; z > -fondo; z -= 7) { colgante(k, 0, 10.6, z, 4.7, 0.36); for (const s of [-1, 1]) k.caja('liso', s * 2.8, 5.4, z - 3.5, 0.1, 0.08, 1.5, LAMPARA) }
  k.quad('liso', [-7.8, 0.2, -fondo], [7.8, 0.2, -fondo], [7.8, 11, -fondo], [-7.8, 11, -fondo], PENUMBRA)
  medioDisco(k, 0, 6.2, -fondo + 0.05, 3.4, 3.4, LUZ_FONDO)
  for (let j = 0; j < 12; j++) { const t = (j / 12) * Math.PI; k.barra('liso', V(0, 6.2, -fondo + 0.1), V(Math.cos(t) * 3.4, 6.2 + Math.sin(t) * 3.4, -fondo + 0.1), 0.09, HIERRO_GRIS) }
  yield
  if (!gente) return
  mesaCafe(k, rng, -1.9, -17.5, 0.2, 2, 0.4); mesaCafe(k, rng, 2.1, -27, 0.2, 0, 1.2)
  persona(k, rng, 1.7, 0.2, -11.4, 1.5, { der: [0.06, -0.28, 0.4], paso: 0.1 }); persona(k, rng, -0.7, 0.2, -24, 0.2, { paso: 0.24 })
  for (const [n, c] of ['#79acd6', '#f2f2ee', '#79acd6'].entries()) { const p = pintura(c, 0.95); for (const s of [1, -1]) hacia(k, 'liso', [-3.6, 5.1 - n * 0.42, -15], [-1.7, 5.05 - n * 0.42, -15.1], [-1.7, 4.63 - n * 0.42, -15.1], [-3.6, 4.68 - n * 0.42, -15], p, [0, 0, s]) }
}
const OCTO = (r: number, i: number): P2 => { const t = (i + 0.5) * (Math.PI / 4); return [Math.sin(t) * r, Math.cos(t) * r] }
/** Two-step octagonal dome, each step with its glazed band. */
function cupula(k: Kit, fino: boolean): void {
  const anillo = (r0: number, y0: number, r1: number, y1: number, tipo: 'chapa' | 'vidrio') => {
    for (let i = 0; i < 8; i++) {
      const q = (r: number, y: number, j: number, d = 0): P3 => { const [x, z] = OCTO(r - d, j); return [x, y - d * 0.5, z] }
      const t = (i + 1) * (Math.PI / 4)
      const n: P3 = [Math.sin(t), (r0 - r1) / Math.max(0.3, y1 - y0), Math.cos(t)]
      hacia(k, tipo === 'chapa' && fino ? 'chapa' : 'liso', q(r0, y0, i), q(r0, y0, i + 1), q(r1, y1, i + 1), q(r1, y1, i), tipo === 'chapa' ? CHAPA : CLARABOYA, n)
      if (!fino) continue
      if (tipo === 'chapa') hacia(k, 'liso', q(r0, y0, i, 0.06), q(r0, y0, i + 1, 0.06), q(r1, y1, i + 1, 0.06), q(r1, y1, i, 0.06), ADENTRO, [-n[0], -n[1], -n[2]])
      else for (let j = 0; j < 9; j++) { const [a, b, c, d] = [q(r0, y0, i), q(r0, y0, i + 1), q(r1, y1, i), q(r1, y1, i + 1)]; const m = (u: P3, v: P3) => V(u[0] + ((v[0] - u[0]) * j) / 9, u[1], u[2] + ((v[2] - u[2]) * j) / 9); k.barra('liso', m(a, b), m(c, d), j ? 0.07 : 0.2, HIERRO_GRIS) }
      k.barra('liso', V(...q(r0, y0, i)), V(...q(r1, y1, i)), 0.16, HIERRO_GRIS).barra('liso', V(...q(r1, y1, i)), V(...q(r1, y1, i + 1)), 0.16, HIERRO_GRIS)
    }
  }
  anillo(10.8, 7, 10.8, 10, 'chapa'); anillo(10.8, 10, 10.5, 11.5, 'vidrio'); anillo(11, 11.5, 4.7, 14.1, 'chapa'); anillo(4.7, 14.1, 4.6, 15.2, 'vidrio'); anillo(5, 15.2, 0.12, 17.1, 'chapa')
  if (!fino) return
  k.tubo('liso', V(0, 17, 0), V(0, 19, 0), 0.06, HIERRO, 6)
  for (let i = 0; i < 8; i++) { const [x, z] = OCTO(10.4, i); k.caja('liso', x, 3.8, z, 0.26, 7.4, 0.26, HIERRO_GRIS, 'XxZz') }
}
/** Octagonal cafe stand under the dome. */
function* quiosco(k: Kit): Generator<void> {
  const rng = seeded(8)
  k.torno('liso', [[2.3, 0.2], [2.3, 1.25], [2.5, 1.25], [2.5, 1.32], [1.9, 1.32]], 0, 0, 0, VERDE, 8).torno('liso', [[2.75, 3], [2.75, 3.5], [0.5, 4.6], [0.3, 5.1], [0.01, 5.5]], 0, 0, 0, VERDE, 8).torno('liso', [[2.75, 2.98], [0.01, 2.98]], 0, 0, 0, LUZ_FONDO, 8)
  for (let i = 0; i < 8; i++) { const [x, z] = OCTO(2.3, i - 0.5); k.caja('liso', x, 2.1, z, 0.1, 1.8, 0.1, VERDE, 'XxZz') }
  k.torno('liso', [[0.9, 1], [0.9, 2.4]], 0, 0, 0, CREMA, 8)
  yield
  for (let i = 0; i < 4; i++) k.en(0, 0, 0, i * (Math.PI / 2) + Math.PI / 8, () => { cartel(k, 'CAFE', 0, 3.1, 2.56, 0.3); if (i % 2) mesaCafe(k, rng, 2.4, 4.9, 0.2, 0) })
}
/** Raised roof of one quarter: louvred sides, two slopes and a glass ridge. */
function cubierta(k: Kit, x0: number, x1: number, z0: number, z1: number, fino: boolean): void {
  const largoX = x1 - x0 > z1 - z0
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  const [l, a] = largoX ? [(x1 - x0) / 2, (z1 - z0) / 2] : [(z1 - z0) / 2, (x1 - x0) / 2]
  k.en(cx, 0, cz, largoX ? 0 : Math.PI / 2, () => {
    k.tramo('liso', -l, l, 6.7, 8.5, -a, a, CHAPA_OSCURA, 'XxZz')
    if (fino) for (let y = 7.2; y < 8.4; y += 0.24) k.tramo('liso', -l - 0.08, l + 0.08, y, y + 0.05, -a - 0.08, a + 0.08, HIERRO_GRIS, 'XxZzY')
    for (const s of [-1, 1]) {
      hacia(k, fino ? 'chapa' : 'liso', [-l - 0.4, 8.45, s * (a + 0.4)], [l + 0.4, 8.45, s * (a + 0.4)], [l + 0.4, 10.2, s * 1.2], [-l - 0.4, 10.2, s * 1.2], CHAPA, [0, 1, s * 0.1])
      hacia(k, 'liso', [-l, 10.5, s * 1.3], [l, 10.5, s * 1.3], [l, 11.1, 0], [-l, 11.1, 0], CLARABOYA, [0, 1, 0])
      hacia(k, 'liso', [s * l, 8.45, -a], [s * l, 8.45, a], [s * l, 10.2, 1.2], [s * l, 10.2, -1.2], CHAPA_OSCURA, [s, 0, 0])
      if (fino) for (let x = -l; x <= l; x += 2.4) k.barra('liso', V(x, 10.5, s * 1.3), V(x, 11.12, 0), 0.07, HIERRO_GRIS)
    }
  })
}

// ---------- Rest of the block ----------
function ventanal(k: Kit, rng: Rng, x: number, y: number, con: boolean, alero: boolean): void {
  k.quad('liso', [x - 0.58, y, 0.02], [x + 0.58, y, 0.02], [x + 0.58, y + 2.6, 0.02], [x - 0.58, y + 2.6, 0.02], vidrio(rng, 0.45))
  for (const s of [-1, 1]) k.caja('liso', x + s * 0.67, y + 1.35, 0.05, 0.18, 2.7, 0.14, MOLDURA, 'XxZ').caja('liso', x + s * 0.3, y + 1, 0.03, 0.5, 0.06, 0.04, MOLDURA, 'Z')
  k.caja('liso', x, y + 1.3, 0.04, 0.09, 2.6, 0.05, MOLDURA, 'Z').caja('liso', x, y + 2.68, 0.06, 1.6, 0.18, 0.16, MOLDURA, 'ZYy').caja('liso', x, y + 1.95, 0.035, 1.16, 0.07, 0.04, MOLDURA, 'Z')
  if (alero) k.caja('liso', x, y + 2.95, 0.14, 1.8, 0.14, 0.32, MOLDURA)
  if (!con) { k.caja('liso', x, y - 0.05, 0.1, 1.6, 0.1, 0.22, MOLDURA, 'ZYy'); return }
  k.caja('liso', x, y - 0.14, 0.28, 1.95, 0.16, 0.56, MOLDURA).caja('calado', x, y + 0.42, 0.28, 1.86, 0.9, 0.5, HIERRO, 'XxZ')
  for (const [z, w, d] of [[0.53, 1.9, 0.05], [0.28, 0.05, 0.5]]) k.caja('liso', x + (w < 1 ? 0.93 : 0), y + 0.9, z, w, 0.05, d, HIERRO, 'ZY')
}
/** Old house of the district: shops below and tall windows with balconies above. */
function casona(k: Kit, rng: Rng, x: number, w: number, pisos: number, muro: Pintura, tiendas: number): void {
  const [pb, alto, h0] = [4.3, 3.9, 3.2]
  const h = pb + pisos * alto
  k.tramo('concrete', x - w / 2, x + w / 2, 0, h + 0.9, -11, -0.3, muro, 'Xxz').tramo('concrete', x - w / 2, x + w / 2, h0 + 0.2, h + 0.9, -0.3, 0, muro, 'XxZ').quad('concrete', [x - w / 2, h, 0], [x + w / 2, h, 0], [x + w / 2, h, -11], [x - w / 2, h, -11], AZOTEA)
  const n = Math.max(2, Math.round(w / 3.6))
  const p = w / n
  const puerta = Math.floor(rng() * n)
  for (let i = 0; i <= n; i++) k.tramo('concrete', Math.max(x - w / 2, x - w / 2 + p * i - 0.4), Math.min(x + w / 2, x - w / 2 + p * i + 0.4), 0, h0 + 0.2, -0.3, 0, muro, 'XxZ')
  k.tramo('liso', x - w / 2, x + w / 2, 0.02, 0.6, 0, 0.05, MOLDURA, 'ZY')
  for (let i = 0; i < n; i++) {
    const [cx, a] = [x - w / 2 + p * (i + 0.5), p - 0.8]
    k.en(cx, 0.2, -0.3, 0, () => {
      if (i === puerta) { k.tramo('liso', -a / 2, a / 2, 0, h0, -0.1, -0.02, muro, 'Z').caja('liso', 0, 1.3, 0, 1.3, 2.6, 0.08, VERDE, 'Z').caja('liso', 0, 2.85, 0, 1.3, 0.42, 0.08, vidrio(rng, 0.9), 'Z'); for (const s of [-1, 1]) for (const y of [0.6, 1.7]) k.caja('liso', s * 0.32, y, 0.05, 0.42, 0.9, 0.04, HIERRO, 'XxZYy') } else if (tiendas < 1 || (i + puerta) % 3 !== 1) cortina(k, a, 0, h0)
      else local(k, rng, pick(rng, ['antiguo', 'libros', 'vinos'] as const), a, h0, false, true)
    })
    for (let f = 0; f < pisos; f++) ventanal(k, rng, cx, pb + f * alto + 0.3, (i + f) % 2 === 0, !f)
  }
  k.tramo('liso', x - w / 2, x + w / 2, pb - 0.3, pb - 0.12, 0, 0.14, MOLDURA, 'ZYy')
  cornisa(k, x - w / 2 + 0.35, x + w / 2 - 0.35, h - 0.35, 0, 0.42, 0.55, MOLDURA)
}
/** Doors on Defensa and Estados Unidos: one storey, balustrade and curved pediment. */
function acceso(k: Kit, rng: Rng, w: number): void {
  k.tramo('concrete', -w / 2, w / 2, 0, 5.6, -11, -0.3, CREMA, 'Xxz').tramo('concrete', -w / 2, w / 2, 3.9, 5.6, -0.3, 0, CREMA, 'XxZ').quad('concrete', [-w / 2, 5.5, 0], [w / 2, 5.5, 0], [w / 2, 5.5, -11], [-w / 2, 5.5, -11], AZOTEA)
  for (const [a, b] of [[-w / 2, -w / 2 + 0.5], [-1.9, -1.25], [1.25, 1.9], [w / 2 - 0.5, w / 2]]) k.tramo('concrete', a, b, 0, 3.9, -0.3, 0, CREMA, 'XxZ').tramo('concrete', a - 0.02, b + 0.02, 0, 1.9, -0.3, 0.02, VERDE, 'XxZ')
  cornisa(k, -w / 2 + 0.3, w / 2 - 0.3, 5.2, 0, 0.4, 0.45, MOLDURA, 'concrete')
  k.tramo('liso', -w / 2, w / 2, 5.6, 5.76, -0.28, 0.06, SILLAR).tramo('liso', -w / 2, w / 2, 6.44, 6.6, -0.3, 0.08, SILLAR)
  for (let x = 2.3; x < w / 2; x += 0.5) for (const s of [-1, 1]) k.caja('liso', s * x, 6.1, -0.1, 0.18, 0.7, 0.18, SILLAR, 'XxZ')
  const f = new THREE.Shape().moveTo(-2, 0).lineTo(-2, 1.05).lineTo(-1.5, 1.15).absellipse(0, 1.15, 1.5, 0.95, Math.PI, 0, true).lineTo(2, 1.05).lineTo(2, 0).closePath() as THREE.Shape
  k.recorte('concrete', f, 0.4, 0, 5.65, -0.3, SILLAR, 8)
  k.en(0, 0.2, -0.3, 0, () => { cuarto(k, 2.5, 3.7, 8, CREMA, MOSAICO); colgante(k, 0, 3.7, -2, 2.8, 0.22); k.en(0, 0, -5, 0, () => mercaderia(k, rng, 'antiguo', 2.4, 3, false, true)); k.tramo('liso', -0.75, 0.75, 2.85, 3.55, 0.02, 0.06, VERDE); cartel(k, 'MERCADO', 0, 3.25, 0.065, 0.2); cartel(k, 'SAN TELMO', 0, 2.95, 0.065, 0.17) })
  const a = w / 2 - 2.4
  for (const [s, t] of [[-1, 'cafe'], [1, 'vinos']] as const) k.en(s * (1.9 + a / 2), 0.2, -0.3, 0, () => local(k, rng, t, a, 3.7, false, true))
  farolMuro(k, 1.6, 2.6, 0)
}

export function mercadoSanTelmo(city: City): Hito {
  const m = manzanaEn(city, -58.3727, -34.6187)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const frentes = lados(borde)
  const portadas = frentes.filter((l) => l.largo > 60)
  const oeste = frentes.reduce((a, b) => (b.x < a.x ? b : a))
  const sur = frentes.reduce((a, b) => (b.z > a.z ? b : a))
  const otros = frentes.filter((l) => l !== oeste && l !== sur)
  const hacen = [[oeste, 1], [sur, -1]] as const
  const ochava = (() => {
    const p = (l: typeof oeste, x: number): P2 => [l.x + Math.cos(l.giro) * x, l.z - Math.sin(l.giro) * x]
    return lados([p(sur, -sur.largo / 2 + CHAFLAN), p(oeste, oeste.largo / 2 - CHAFLAN)])[0]
  })()
  function* techos(k: Kit, fino: boolean): Generator<void> {
    k.piso('liso', [[-57, -24], [31, -24], [31, 53], [-50, 55], [-55.5, 50]], 6.7, AZOTEA)
    for (const [x0, x1, z0, z1] of [[-52, -7, -21, -8.5], [-50, -12, 11, 47], [12, 27, 12, 46], [12, 27, -21, -12]]) { cubierta(k, x0, x1, z0, z1, fino); yield }
    k.en(0, 0, -0.6, 0, () => cupula(k, fino))
  }
  return {
    id: 'mercado-san-telmo', x: m.cx, z: m.cz, giro: 0, radio: 90, manzanas: [m],
    luces: portadas.map((l) => ({ x: m.cx + l.x + Math.sin(l.giro) * 3, z: m.cz + l.z + Math.cos(l.giro) * 3, radius: 15, color: '#ffc27a', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, BALDOSA)
      for (const _ of techos(k, false)) void _
      const [rng, muros] = [seeded(1897), k.marca()]
      for (const [l, e] of hacen) k.en(l.x, 0, l.z, l.giro, () => { for (const g of [frente(k, rng, l.largo, e, false), portada(k, false)]) for (const _ of g) void _; k.en(0, 0, 0, 0, () => boveda(k, -6.4, -48, false)) })
      k.en(ochava.x, 0, ochava.z, ochava.giro, () => esquina(k, ochava.largo, false))
      for (const l of [...otros, oeste, sur]) k.en(l.x, 0, l.z, l.giro, () => { for (const [x, w, h] of lotes(l)) k.tramo('liso', x - w / 2, x + w / 2, 0.1, h ? 5.2 + h * 3.9 : 5.6, -11, 0, h ? CASAS_L[tono(x)] : CREMA_L, 'XxZzY') })
      k.bano(muros, '#ffb66e', (x, y, z) => noche(frentes, x, y, z))
    },
    *cerca(k) {
      const rng = seeded(1897)
      k.piso('tiles', borde, 0.18, BALDOSA)
      yield* techos(k, true)
      yield
      const calle = k.marca()
      for (const [l, e] of hacen) yield* k.enPartes(l.x, 0, l.z, l.giro, (function* () { yield* portada(k, true); yield* k.enPartes(0, 0, -0.35, 0, frente(k, rng, l.largo, e, true)) })())
      k.en(ochava.x, 0, ochava.z, ochava.giro, () => esquina(k, ochava.largo, true))
      yield
      for (const l of [...otros, oeste, sur]) for (const [x, w, h] of lotes(l)) { k.en(l.x, 0, l.z, l.giro, () => (h ? casona(k, rng, x, w, h, CASAS[tono(x)], l === oeste || l === sur ? 1 : Math.round(Math.abs(x) / 11) % 2) : acceso(k, rng, w))); yield }
      yield* k.banoPartes(calle, '#ffb66e', (x, y, z) => noche(frentes, x, y, z))
      const adentro = k.marca()
      for (const [l] of hacen) { const centro = Math.abs(l === oeste ? l.x : l.z + 0.6); yield* k.enPartes(l.x, 0, l.z, l.giro, brazo(k, rng, centro, centro + 26, l === oeste)) }
      yield* k.enPartes(0, 0, -0.6, 0, quiosco(k))
      yield* k.banoPartes(adentro, '#ffbf80', (_, y) => 0.42 * Math.max(0.12, 1 - Math.max(0, y - 3) / 7))
    },
  }
  function lotes(l: typeof oeste): [number, number, number][] {
    const e = hacen.find(([q]) => q === l)?.[1]
    if (e) { const w = (l.largo / 2 - LARGO) / 3; return [0, 1, 2].map((i) => [-e * (LARGO + w * (i + 0.5)), w, 1 + ((i + (e > 0 ? 0 : 1)) % 2)]) }
    const n = Math.round((l.largo / 2 - 7) / 11)
    const w = (l.largo / 2 - 7) / n
    return [[0, 14, 0], ...[-1, 1].flatMap((s) => Array.from({ length: n }, (_, i): [number, number, number] => [s * (7 + w * (i + 0.5)), w, 1 + ((i * 2 + (s > 0 ? 1 : 0)) % 3 ? 0 : 1)]))]
  }
}
const tono = (x: number) => Math.abs(Math.round(x * 0.37)) % CASAS.length
/** Shop light: strong inside the shopfronts, a soft wash low on the walls. */
function noche(frentes: ReturnType<typeof lados>, x: number, y: number, z: number): number {
  let d = Infinity
  for (const l of frentes) d = Math.min(d, -((x - l.x) * Math.sin(l.giro) + (z - l.z) * Math.cos(l.giro)))
  if (y > 12.6) return 0
  if (d > 0.45) return y < 4 ? 0.2 + 0.16 * Math.min(1, y / 2.4) : 0.12
  return 0.16 * Math.exp(-(((y - 3) / 2.6) ** 2)) + (y > 7 ? 0.05 : 0)
}
