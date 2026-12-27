import * as camas from './camas'
import { decimar, type Onda, pico, SR } from './dsp'
import * as cosas from './cosas'
import * as escenas from './escena'
import * as fauna from './fauna'
import * as golpes from './golpes'
import * as inst from './instrumentos'
import * as ui from './interfaz'
import * as manias from './manias'
import * as oficio from './oficio'
import * as autos from './vehiculos'
import * as voz from './voz'

export interface Receta {
  id: string
  hacer: () => Onda[]
  lazo?: readonly [number, number]
  mitad?: boolean
}
/** 16 bits per sample and the peak apart: half the memory until someone plays it. */
export interface Hecho { id: string; canales: Int16Array<ArrayBuffer>[]; pico: number; sr: number; lazo?: readonly [number, number] }

export const varios = (id: string, n: number, f: (i: number) => Onda[]): Receta[] => Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, hacer: () => f(i) }))
export const uno = (id: string, hacer: () => Onda[]): Receta => ({ id, hacer })
export function cama(id: string, hacer: () => Onda | Onda[], mitad = false): Receta {
  return { id, mitad, lazo: [0, Infinity], hacer: () => { const o = hacer(); return parejo(Array.isArray(o) ? o : [o]) } }
}
function parejo(c: Onda[]): Onda[] {
  let e = 0
  for (const x of c) for (const s of x) e += s * s
  const k = Math.min(0.13 / Math.sqrt(e / (c.length * c[0].length)), 0.97 / pico(c))
  return c.map((x) => x.map((s) => s * k))
}
export const escala = (id: string, desde: number, hasta: number, paso: number, f: (m: number) => Onda[], extra: Partial<Receta> = {}): Receta[] =>
  Array.from({ length: Math.floor((hasta - desde) / paso) + 1 }, (_, i) => ({ id: `${id}/${desde + i * paso}`, hacer: () => f(desde + i * paso), ...extra }))
export const SOSTENIDO = { lazo: [inst.ATAQUE, inst.ATAQUE + inst.LAZO], mitad: true } as const
export const MITAD = { mitad: true } as const

const BRILLANTES = ['chupetines', 'gomitas', 'panuelos', 'flores', 'paraguas', 'campera', 'herramientas', 'empanada', 'cargador'] as const
const OPACAS = ['celu', 'termo', 'guitarra', 'pelota', 'matafuego', 'estereo'] as const
const opacos = (...rs: Receta[]): Receta[] => rs.map((r) => ({ ...r, ...MITAD }))

/** In order of urgency: first what is heard on the title screen. */
export const RECETAS: readonly Receta[] = [
  uno('uiTap', ui.uiTap), uno('uiAbrir', ui.uiAbrir), uno('uiCerrar', ui.uiCerrar),
  ...['calle', 'abierto', 'sala'].map((k): Receta => ({ id: `ir/${k}`, hacer: { calle: camas.impulsoCalle, abierto: camas.impulsoAbierto, sala: camas.impulsoSala }[k]! })),
  ...escala('piano', 36, 88, 4, inst.piano, MITAD), ...escala('bandoneon', 50, 86, 4, inst.bandoneon, SOSTENIDO), ...escala('cuerdas', 45, 75, 6, inst.cuerdas, SOSTENIDO),
  cama('viento', camas.viento, true), cama('ciudad', camas.ciudad, true),
  ...escala('bajo', 28, 52, 4, inst.bajo, MITAD), ...escala('contrabajo', 28, 52, 4, inst.contrabajo, MITAD), ...escala('keytar', 57, 90, 3, inst.keytar), ...escala('organo', 52, 80, 4, inst.organo, MITAD), ...escala('acordeon', 57, 85, 4, inst.acordeon, SOSTENIDO),
  ...varios('guiraLarga', 3, inst.guiraLarga), ...varios('guiraCorta', 3, inst.guiraCorta), ...varios('conga', 2, inst.congaAbierta), ...varios('congaDedo', 2, inst.congaDedo), uno('congaSlap', inst.congaSlap),
  uno('campana', inst.campana), ...varios('octapad', 3, inst.octapad), ...varios('timbal', 2, inst.timbal), uno('bombo', inst.bombo), ...varios('escobilla', 2, inst.escobilla), uno('aro', inst.aro), uno('tic', inst.tic),
  uno('subida', inst.subida), uno('platillo', inst.platillo), ...varios('palmas', 2, (i) => ui.aplaudir(1760 + i)), uno('eh', voz.ehGrupo), ...escala('sub', 26, 38, 6, inst.sub, MITAD),
  { ...uno('vuelo', golpes.vuelo), ...MITAD }, ...varios('whoosh', 3, golpes.whoosh),
  ...varios('pasoVereda', 6, golpes.pasoVereda), ...varios('pasoCalle', 6, golpes.pasoCalle), ...varios('silbido', 3, ui.silbido),
  ...varios('dale', 5, voz.daleSuelto), ...varios('daleTriple', 2, voz.daleTriple), ...varios('ahi', 3, voz.ahi), ...varios('quebra', 3, voz.quebra), ...varios('reclamo', 5, voz.reclamo), ...varios('ternura', 3, voz.ternura),
  ...Object.entries(autos.MOTORES).map(([k, m]) => cama(`motor/${k}`, () => autos.lazoMotor(m))), cama('rodadura', autos.lazoRodadura, true),
  ...varios('bocina', 3, autos.bocina), ...varios('bocinaBondi', 2, autos.bocinaBondi), ...varios('freno', 2, autos.freno), ...varios('chirrido', 3, autos.chirrido), uno('aire', autos.aire),
  ...varios('toque', 3, golpes.toque), ...varios('choque', 2, golpes.choque), ...varios('puerta', 2, golpes.puerta), uno('reja', golpes.reja), uno('esposas', golpes.esposas), ...varios('carta', 3, golpes.carta), uno('reparte', golpes.reparte), uno('mesazo', golpes.mesazo), uno('sensor', ui.sensor),
  ...varios('moneda', 3, golpes.moneda), ...varios('billete', 3, golpes.billete), uno('clavado', ui.clavado), uno('bien', ui.bien), uno('mal', ui.mal), uno('compra', ui.compra), uno('telefono', ui.telefono),
  ...varios('latigo', 3, golpes.latigo), ...varios('golpe', 3, golpes.golpe), ...varios('rayon', 3, golpes.rayon), ...varios('vidrio', 2, golpes.vidrio), uno('estallido', () => golpes.estallido(0)), ...varios('desinfla', 2, golpes.desinfla), ...varios('desplome', 2, golpes.desplome), ...varios('pis', 3, oficio.pis), { ...uno('alarma', autos.alarma), ...MITAD }, { ...uno('sirena', autos.sirena), ...MITAD },
  ...varios('gorrion', 5, fauna.gorrion), ...varios('benteveo', 2, fauna.benteveo), uno('hornero', fauna.hornero), ...varios('paloma', 2, fauna.paloma), ...varios('ladrido', 3, voz.ladrido), cama('grillos', fauna.grillos, true),
  cama('lluvia', camas.lluvia), cama('chapa', camas.lluviaChapa), cama('murmullo', voz.murmullo, true),
  ...[0, 1].flatMap((i): Receta[] => [{ id: `trueno${i}`, hacer: () => golpes.trueno(false, i), ...MITAD }, { id: `truenoLejos${i}`, hacer: () => golpes.trueno(true, i), ...MITAD }]),
  { ...uno('gol0', voz.golMultitud), ...MITAD }, ...varios('persiana', 2, golpes.persiana), { ...uno('ovni', ui.ovni), ...MITAD }, uno('apagon', fauna.apagon),
  ...varios('rociador', 2, oficio.rociador), ...varios('limpiavidrios', 3, oficio.limpiavidrios), uno('ofrecer', oficio.ofrecer), ...varios('venta', 3, oficio.venta), uno('cafe', oficio.cafe), ...varios('ropa', 2, oficio.ropa), ...varios('pregon', 5, voz.pregon),
  cama('radio/cumbia', camas.radioCumbia, true), cama('radio/relator', () => camas.porParlante(voz.relator()), true),
  ...[2, 3, 4].flatMap((n) => varios(`trapazo/${n}/`, 2, (i) => manias.trapazo(n, i))), ...varios('pasoCharco', 4, manias.pasoCharco), ...varios('chillaSuela', 3, manias.chillaSuela),
  ...BRILLANTES.map((k) => uno(`cosa/${k}`, cosas[k])), ...opacos(...OPACAS.map((k) => uno(`cosa/${k}`, cosas[k]))),
  ...varios('vueltaChori', 2, cosas.vueltaChori), ...varios('obturador', 2, escenas.obturador), uno('caja', escenas.caja), uno('aviso', escenas.aviso), uno('fafafa', manias.fafafa), uno('mareo', manias.mareo), ...varios('copas', 2, escenas.copas), cama('brasa', escenas.brasa, true), cama('jadeo', escenas.jadeo, true),
  ...opacos(
    ...[1, 2, 3].map((n) => uno(`silba/${n}`, () => manias.silbato(n))), ...[1, 2, 3, 4].flatMap((n) => [uno(`mate/${n}`, () => manias.mate(n)), uno(`chamuyo/${n}`, () => voz.chamuyo(n))]), uno('cebar', manias.cebar),
    ...varios('cono', 2, cosas.cono), uno('parlante', cosas.parlante), uno('fuego', cosas.fuego), ...varios('silla', 2, cosas.silla), uno('objetivo', escenas.objetivo), uno('conquista', escenas.conquista), ...varios('corneta', 2, escenas.corneta), uno('bocinaLimo', escenas.bocinaLimo), uno('handy', escenas.handy),
    ...varios('aplauso', 2, escenas.aplauso), ...varios('martillo', 2, escenas.martillo), ...varios('maullido', 2, escenas.maullido), ...varios('mueble', 2, escenas.mueble), uno('noArranca', escenas.noArranca), ...varios('cantito', 2, voz.cantito), ...varios('risas', 2, voz.risas), ...varios('esfuerzo', 2, voz.esfuerzo),
  ),
]

export function cocinar(r: Receta): Hecho {
  const canales = r.hacer()
  const seg = canales[0].length / SR, listos = r.mitad ? canales.map((c) => decimar(c, r.lazo?.[0] === 0)) : canales, alto = pico(listos) || 1
  return { id: r.id, canales: listos.map((c) => Int16Array.from(c, (x) => Math.round(x / alto * 32767))), pico: alto, sr: r.mitad ? SR / 2 : SR, lazo: r.lazo && [r.lazo[0], Math.min(seg, r.lazo[1])] }
}
