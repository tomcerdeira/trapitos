// No three or DOM.
import type { Llamado } from './sabor'
import type { HazanaId } from './hazanas'
import type { Esquina, Lugar } from './imperio'
import type { Visita } from './novia'
import type { Puesta, RopaId } from './ropa'
import type { BotinId, CosaId } from './ventas'

export type Rng = () => number

export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]

export function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  return list
    .map((v) => [rng(), v] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v)
}

export const plata = (n: number) => `$${(Math.round(n / 100) * 100).toLocaleString('es-AR')}`

export type BarrioId = 'boca' | 'mataderos' | 'santelmo' | 'palermo' | 'nunez' | 'recoleta' | 'madero' | 'obelisco'

export interface Barrio {
  id: BarrioId
  name: string
  lon: number
  lat: number
  cost: number
  mult: number
  blurb: string
  sky: [string, string]
  sun: string
}

export const BARRIOS: Barrio[] = [
  { id: 'boca', name: 'La Boca', lon: -58.363, lat: -34.6345, cost: 0, mult: 1, blurb: 'Tu primera cuadra. Chapa pintada y turistas perdidos.', sky: ['#5b93c4', '#dbe3e2'], sun: '#fff1d8' },
  { id: 'mataderos', name: 'Mataderos', lon: -58.49994, lat: -34.6624, cost: 60_000, mult: 1.5, blurb: 'Feria, empanadas y fletes que no doblan.', sky: ['#6c9cc0', '#e3ddcb'], sun: '#ffedcd' },
  { id: 'santelmo', name: 'San Telmo', lon: -58.3725, lat: -34.6205, cost: 160_000, mult: 2.1, blurb: 'Adoquines y anticuarios. Los domingos es un caos.', sky: ['#7f8fae', '#efc79c'], sun: '#ffd3a0' },
  { id: 'palermo', name: 'Palermo', lon: -58.4117, lat: -34.5735, cost: 380_000, mult: 3, blurb: 'Brunch, jacarandás y cuatro por cuatro que nunca vieron barro.', sky: ['#6d95c6', '#e6dfe4'], sun: '#fff0e0' },
  { id: 'nunez', name: 'Núñez', lon: -58.4498, lat: -34.5475, cost: 800_000, mult: 4.2, blurb: 'Día de partido. Todos llegan tarde y nadie sabe estacionar.', sky: ['#4c8bc6', '#d6e4ec'], sun: '#ffffff' },
  { id: 'recoleta', name: 'Recoleta', lon: -58.393, lat: -34.5855, cost: 1_300_000, mult: 6, blurb: 'Balcones franceses. La propina viene con mala cara.', sky: ['#6a9cc9', '#e6e6de'], sun: '#fff6e4' },
  { id: 'madero', name: 'Puerto Madero', lon: -58.3615, lat: -34.6115, cost: 2_400_000, mult: 8.5, blurb: 'Torres, diques y autos que valen más que la cuadra.', sky: ['#46587f', '#eab690'], sun: '#ffc592' },
  { id: 'obelisco', name: 'El Obelisco', lon: -58.3816, lat: -34.6037, cost: 4_500_000, mult: 12, blurb: 'La 9 de Julio. No hay nada más arriba que esto.', sky: ['#3a4668', '#d99a80'], sun: '#ffbd98' },
]

export const barrioById = (id: BarrioId) => BARRIOS.find((b) => b.id === id)!

export type CarKind = 'fitito' | 'sedan' | 'taxi' | 'suv' | 'pickup' | 'flete' | 'cabrio' | 'limo' | 'bus' | 'ufo'

export interface CarSpec {
  kind: CarKind
  name: string
  len: number
  width: number
  vmax: number
  acc: number
  pay: number
  tier: number
}

export const CARS: Record<CarKind, CarSpec> = {
  fitito: { kind: 'fitito', name: 'Fiat 147', len: 3.6, width: 1.62, vmax: 2.3, acc: 2, pay: 0.8, tier: 0 },
  sedan: { kind: 'sedan', name: 'Auto', len: 4.4, width: 1.95, vmax: 2.6, acc: 1.9, pay: 1, tier: 0 },
  taxi: { kind: 'taxi', name: 'Tacho', len: 4.4, width: 1.95, vmax: 3, acc: 2.4, pay: 1, tier: 0 },
  pickup: { kind: 'pickup', name: 'Chata', len: 5.2, width: 2.07, vmax: 2.7, acc: 2, pay: 1.2, tier: 0 },
  flete: { kind: 'flete', name: 'Flete', len: 5.6, width: 2.4, vmax: 2.2, acc: 1.4, pay: 1.3, tier: 1 },
  suv: { kind: 'suv', name: 'Cuatro por cuatro', len: 4.6, width: 2.1, vmax: 2.9, acc: 2.3, pay: 1.5, tier: 2 },
  cabrio: { kind: 'cabrio', name: 'Deportivo', len: 4.3, width: 1.94, vmax: 3.5, acc: 3.2, pay: 2, tier: 3 },
  limo: { kind: 'limo', name: 'Limusina de quinceañera', len: 7.8, width: 2, vmax: 2.6, acc: 1.7, pay: 3, tier: 9 },
  bus: { kind: 'bus', name: 'Micro de los campeones', len: 9, width: 2.2, vmax: 2.4, acc: 1.3, pay: 5, tier: 9 },
  ufo: { kind: 'ufo', name: 'Plato volador', len: 5, width: 5, vmax: 3.2, acc: 2.6, pay: 4, tier: 9 },
}

const PAINT = ['#8e1b16', '#1d3f7a', '#e9e7e0', '#b9bcc0', '#5d6268', '#17181b', '#2f5a45', '#c9b48a', '#6f8fa8']

export interface CarPlan { /** Makes the driver as hard as that place. Without it, the driver is as easy as in La Boca. */ place?: BarrioId; returning?: 'happy' | 'upset'; spec: CarSpec; color: string; driver: Driver; line: string; slack: number; /** Same number, same car and same driving. */ seed?: number; /** Drives worse than usual. */ bravo?: boolean }

export function planCar(rng: Rng, tier: number, forced?: CarKind): CarPlan {
  const pool = Object.values(CARS).filter((c) => c.tier <= tier)
  const spec = forced ? CARS[forced] : pick(rng, pool)
  const driver =
    spec.kind === 'ufo' ? ALIEN
    : spec.kind === 'bus' ? CAMPEON
    : spec.kind === 'limo' ? QUINCE
    : spec.kind === 'taxi' ? TACHERO
    : pick(rng, DRIVERS)
  return { spec, color: pick(rng, PAINT), driver, line: pick(rng, driver.lines), slack: 1.5 + rng() * 0.9 }
}

export interface Conocido { kind: CarKind; color: string; driver: string; bien: boolean }
const MEMORIA = 6
const VUELVE = {
  bien: ['¡Mi trapito de confianza! Todo tuyo.', 'Volví porque vos me lo cuidás bien.', '¿Te acordás de mí? Me lo dejaste impecable.'],
  mal: ['Vos... ¡vos me arruinaste el auto!', 'Otra vez vos. Te estoy mirando, eh.', 'Todavía estoy pagando el chapista.'],
}

export const recordar = (list: readonly Conocido[], { spec, color, driver }: CarPlan, bien: boolean): Conocido[] =>
  ['limo', 'bus', 'ufo'].includes(spec.kind) ? [...list] : [{ kind: spec.kind, color, driver: driver.name, bien }, ...list].slice(0, MEMORIA)
export function planVuelta(rng: Rng, c: Conocido): CarPlan {
  return { ...planCar(rng, 0, c.kind), returning: c.bien ? 'happy' : 'upset', color: c.color, driver: [...DRIVERS, TACHERO].find((d) => d.name === c.driver) ?? TACHERO, line: pick(rng, VUELVE[c.bien ? 'bien' : 'mal']) }
}

export const conHincha = (rng: Rng, plan: CarPlan): CarPlan => ({ ...plan, driver: HINCHA, line: pick(rng, HINCHA.lines) })

export interface Driver {
  name: string
  lines: string[]
  tarifa: number
  picante: number
  gracias: readonly string[]
  chau: readonly string[] // the first one also fits a crash
  kind?: boolean
}

const HINCHA: Driver = { name: 'Hincha', lines: ['¡Dale que empieza! ¿Cuánto es?', '¡Me pierdo el himno, maestro!', 'Si ganamos te doy el doble. Te juro.'], tarifa: 0.9, picante: 0.55, gracias: ['¡Vamos, carajo!', 'Tomá. Traés suerte, eh.'], chau: ['¡Lo pagás en el arco, eh!', '¿Ese precio incluye la platea?', '¡Pecho frío!'] }
const DRIVERS: Driver[] = [
  { name: 'Turista', lines: ['Hello! How much, my friend?', 'Is this... official?', 'Oi! Quanto custa, amigo?'], tarifa: 0.98, picante: 0.85, gracias: ['Wow, so authentic!', 'Muito obrigado, amigo!'], chau: ['I read about this online!', 'No, no, no. Police?', 'Sorry, no pesos!'] },
  { name: 'Jubilado', lines: ['Cobro la mínima, pibe.', 'Vengo a la farmacia, nene. Dos minutos.', 'Este auto lo saqué cero kilómetro en el 82.'], tarifa: 0.35, picante: 0, gracias: ['Sos un sol, querido.', 'Tomá, nene. Para un café.'], chau: ['¡Qué barbaridad! ¡En mi época...!', 'Con eso como una semana, nene.', 'Me vuelvo en colectivo la próxima.'], kind: true },
  { name: 'Cheto', lines: ['Tipo, cuidámelo bien, ¿ok?', 'Estoy re tarde al brunch, bro.', 'No lo toques. Literal, no lo toques.'], tarifa: 0.92, picante: 0.62, gracias: ['Tomá, quedate con el vuelto.', 'Gracias, bro. Re crack.'], chau: ['Nada que ver, bro.', 'Te juro que no tengo efectivo, tipo nada.', 'Ay, no. Qué bajón, bro.'] },
  { name: 'Recién recibida', lines: ['Es la primera vez que lo saco. ¿Estoy cerca?', 'Rendí el registro ayer. No me grites.'], tarifa: 0.85, picante: 0.35, gracias: ['¡No lo puedo creer, estacioné!', 'Le voy a contar a mi instructor.'], chau: ['¡Bastante nerviosa estoy ya!', '¡Me gasté todo en el registro!', '¿Eso no lo tomaban en el examen?'] },
  HINCHA,
  { name: 'Porteño de ley', lines: ['¿Y vos quién sos? ¿El dueño de la calle?', 'La calle es pública, flaco.', 'Yo pago mis impuestos, eh.'], tarifa: 0.3, picante: 0.04, gracias: ['Tomá. Pero que conste.', 'Está bien. Hoy estoy de buen humor.'], chau: ['¡Llamo a un móvil!', 'Mostrame la ordenanza, a ver.', '¿Me viste cara de turista?'] },
  { name: 'Influencer', lines: ['Hola, mi gente, acá con un trapito REAL.', '¿Hacés canje? Te etiqueto.', 'Repetilo mirando a cámara, porfa.'], tarifa: 0.7, picante: 0.5, gracias: ['Esto va directo a historias.', 'Te etiqueto y te pago. Doble premio.'], chau: ['Te hago un hilo. Vas a ver.', 'Yo cobro por venir, amor.', 'Mi gente, miren lo que me pide.'] },
  { name: 'Mamá al volante', lines: ['¡Bajen del auto! ¡Sin pelear! ¿Cuánto?', 'Llego tarde al cole, al dentista y a la vida.'], tarifa: 0.88, picante: 0.3, gracias: ['Sos el único que me ayudó hoy.', 'Tomá. ¡Chicos, saluden al señor!'], chau: ['¡A tu madre le voy a contar!', '¡Ya pagué el cole, el inglés y el dentista!', 'A la cuenta de tres te corrés. Uno...'] },
  { name: 'Economista de la tele', lines: ['¿Ese precio es en pesos constantes?', 'Te pago a 30, 60 y 90.', 'Depende del contexto internacional.'], tarifa: 0.6, picante: 0.45, gracias: ['Precio de equilibrio. Impecable.', 'Lo anoto como inversión.'], chau: ['No hay plata.', 'Eso es inflación de vereda.', 'El mercado dice que no.'] },
]
const TACHERO: Driver = { name: 'Tachero', lines: ['¿A mí me vas a cobrar? ¿A mí?', 'Yo a esta cuadra la inventé, pibe.', 'Esto lo arreglo yo en cinco minutos. El país, digo.'], tarifa: 0.2, picante: 0.02, gracias: ['Entre laburantes nos entendemos.', 'Tomá, pibe. Y no lo cuentes en la parada.'], chau: ['¡Pero andá a laburar!', 'Con lo que está la nafta...', 'Yo cobro la bajada, no la pago.'], kind: true }
const QUINCE: Driver = { name: 'Chofer de la quinceañera', lines: ['Hay catorce pibas gritando. Apurate.'], tarifa: 0.95, picante: 0.8, gracias: ['¡Te ganaste una porción de torta!'], chau: ['Ni torta ni nada.'] }
const ALIEN: Driver = { name: 'Marciano', lines: ['LLÉVAME CON TU LÍDER. ¿SE PAGA CON QR?', 'BIP. ¿ESTO ES UN LUGAR O UN GARAJE?'], tarifa: 0.9, picante: 0.9, gracias: ['ESTE PLANETA TIENE FUTURO.'], chau: ['VOLVEREMOS. CON GRÚA.'] }
const CAMPEON: Driver = { name: 'Chofer del micro', lines: ['Hay cinco millones de personas atrás. Tranquilo.'], tarifa: 1, picante: 0.95, gracias: ['¡Dale campeón, dale campeón!'], chau: ['¡Se nos cae uno del techo!'] }

export type Price = 'voluntad' | 'tarifa' | 'picante' | 'partido'
export type Grade = 'clavado' | 'bien' | 'lejos' | 'choque'

const PRICE_MULT: Record<Price, number> = { voluntad: 0.8, tarifa: 1.6, picante: 2.7, partido: 4.2 }

const GRADE_MULT: Record<Grade, number> = { clavado: 1.5, bien: 1, lejos: 0.6, choque: 0 }
const GRADE_LUCK: Record<Grade, number> = { clavado: 0.12, bien: 0, lejos: -0.2, choque: -1 }

export const comboMult = (combo: number) => 1 + Math.min(combo, 10) * 0.1

export const priceFor = (barrio: Barrio, car: CarSpec, price: Price) => 2500 * barrio.mult * car.pay * PRICE_MULT[price]

interface TipInput { barrio: Barrio; plan: CarPlan; price: Price; grade: Grade; combo: number; labia: number; boost: number }

export function resolveTip(rng: Rng, t: TipInput): { ok: boolean; amount: number } {
  const chance =
    t.price === 'voluntad' ? 1
    : (t.price === 'tarifa' ? t.plan.driver.tarifa : t.price === 'picante' ? t.plan.driver.picante : 0.08 + t.plan.driver.picante * 0.55) + (GRADE_LUCK[t.grade] + t.labia * 0.06) * (t.price === 'partido' ? 0.5 : 1)
  const ok = t.grade !== 'choque' && rng() < chance
  const amount = ok ? priceFor(t.barrio, t.plan.spec, t.price) * GRADE_MULT[t.grade] * comboMult(t.combo) * t.boost : 0
  return { ok, amount: Math.round(amount / 100) * 100 }
}

export const crashCost = (barrio: Barrio, car: CarSpec) => Math.round((1500 * barrio.mult * car.pay) / 100) * 100

export type SelfUp = 'trapo' | 'llantas' | 'labia' | 'mate' | 'silbato'
export type SpotUp = 'conos' | 'parlante' | 'chori' | 'perro'

export interface Upgrade<K> { id: K; name: string; levels: string[]; base: number; growth: number }

export const SELF_UPS: Upgrade<SelfUp>[] = [
  { id: 'trapo', name: 'Trapo', levels: ['Franela limpia', 'Rejilla premium', 'Toalla de hotel', 'Trapo de oro'], base: 14_000, growth: 3.4 },
  { id: 'llantas', name: 'Zapatillas', levels: ['De feria', 'Con cámara de aire', 'Altas llantas', 'Edición limitada'], base: 12_000, growth: 3.3 },
  { id: 'labia', name: 'Chamuyo', levels: ['"Jefe"', '"Maestro"', '"Capo di tutti"', 'Doctorado en verso'], base: 16_000, growth: 3.4 },
  { id: 'mate', name: 'Mate', levels: ['Lavado', 'Amargo', 'Con yuyos', 'De la abuela'], base: 18_000, growth: 3.5 },
  { id: 'silbato', name: 'Silbato', levels: ['De plástico', 'De árbitro', 'De final del mundo'], base: 10_000, growth: 3.6 },
]
export const SELF_EFFECT: Record<SelfUp, string> = {
  trapo: 'La zona verde es más grande.',
  llantas: 'Llegás antes al próximo auto.',
  labia: 'Te aceptan más los precios altos.',
  mate: 'Más pulso: te perdonan el auto un poco torcido.',
  silbato: 'Echás a los chorros con menos toques.',
}

export const SPOT_UPS: Upgrade<SpotUp>[] = [
  { id: 'conos', name: 'Conos', levels: ['Un cono robado', 'Tres conos', 'Cajón de verdulería'], base: 9_000, growth: 2.6 },
  { id: 'parlante', name: 'Parlante', levels: ['Cumbia bajita', 'Cumbia al palo', 'Boliche en la vereda'], base: 11_000, growth: 2.6 },
  { id: 'chori', name: 'Puesto de chori', levels: ['Parrillita', 'Con chimi', 'Bondiola gourmet'], base: 13_000, growth: 2.7 },
  { id: 'perro', name: 'Perro guardián', levels: ['Firulais'], base: 30_000, growth: 1 },
]
export const SPOT_EFFECT: Record<SpotUp, string> = {
  conos: 'Guardás más lugares libres en la cuadra.',
  parlante: 'Todas las propinas de la cuadra suben 15%.',
  chori: 'Entra plata sola por cada auto.',
  perro: 'Espanta al primer chorro del día. A los demás los agarra del pantalón.',
}

export const upCost = (u: Upgrade<string>, lvl: number, mult = 1) => Math.round((u.base * u.growth ** lvl * mult) / 500) * 500

export const choriIncome = (barrio: Barrio, lvl: number) => 500 * lvl * barrio.mult

export interface Stats { parked: number; perfect: number; crashes: number; maxCombo: number; row: number; best: number; picantes: number; earned: number; sold: number; voluntad: number; tarifa: number; pegaditos: number; kiosco: number; desquites: number; vidrios: number; chupetines: number; regalos: number; botellas: number; saludos: number; cancha: number }
export const emptyStats = (): Stats => ({ parked: 0, perfect: 0, crashes: 0, maxCombo: 0, row: 0, best: Infinity, picantes: 0, earned: 0, sold: 0, voluntad: 0, tarifa: 0, pegaditos: 0, kiosco: 0, desquites: 0, vidrios: 0, chupetines: 0, regalos: 0, botellas: 0, saludos: 0, cancha: 0 })

/** The goals that you do on foot, away from the parking. */
export type ChangaId = 'vidrios' | 'chupetines' | 'regalo' | 'botellas' | 'saludo' | 'cancha'
export type GoalId = ChangaId | 'clavados' | 'sanos' | 'cerca' | 'seguidos' | 'picantes' | 'autos' | 'ventas' | 'voluntad' | 'tarifa' | 'pegaditos' | 'kiosco' | 'desquite'
export interface Goal { id: GoalId; text: string; of: number; count: (s: Stats) => number; lost?: (s: Stats) => boolean }
const FIRST_DAYS = 3
const GOALS_A_DAY = 3
export const PEGADITO = 25 // cm
const PRICE_GOALS: readonly GoalId[] = ['picantes', 'voluntad', 'tarifa']
const NOT_AT_FIRST: readonly GoalId[] = ['kiosco', 'desquite']
const CHANGAS: readonly GoalId[] = ['cancha', 'vidrios', 'chupetines', 'regalo', 'botellas', 'saludo']
const CHANGAS_A_DAY = 2
export const goalsFor = (day: number): Goal[] => {
  const n = day <= FIRST_DAYS ? { clavados: 2, sanos: 3, cm: 20, picantes: 1, autos: 5, ventas: 2, voluntad: 2, tarifa: 2, pegaditos: 2, vidrios: 1, chupetines: 2, botellas: 3 } : { clavados: 3, sanos: 8, cm: 10, picantes: 2, autos: 11, ventas: 5, voluntad: 4, tarifa: 4, pegaditos: 5, vidrios: 3, chupetines: 4, botellas: 5 }
  return [
    { id: 'clavados', text: `Clavá ${n.clavados} autos`, of: n.clavados, count: (s) => s.perfect },
    { id: 'sanos', text: `Estacioná ${n.sanos} sin chocar ninguno`, of: n.sanos, count: (s) => s.parked, lost: (s) => s.crashes > 0 },
    { id: 'cerca', text: `Dejá uno a menos de ${n.cm} cm`, of: 1, count: (s) => (s.best < n.cm ? 1 : 0) },
    { id: 'seguidos', text: 'Clavá 2 seguidos', of: 1, count: (s) => (s.row >= 2 ? 1 : 0) },
    { id: 'picantes', text: n.picantes > 1 ? `Cobrá picante ${n.picantes} veces` : 'Cobrá picante una vez', of: n.picantes, count: (s) => s.picantes },
    { id: 'autos', text: `Estacioná ${n.autos} autos`, of: n.autos, count: (s) => s.parked },
    { id: 'ventas', text: `Vendé ${n.ventas} cosas`, of: n.ventas, count: (s) => s.sold },
    { id: 'voluntad', text: `Cobrá a voluntad ${n.voluntad} veces`, of: n.voluntad, count: (s) => s.voluntad },
    { id: 'tarifa', text: `Cobrá la tarifa ${n.tarifa} veces`, of: n.tarifa, count: (s) => s.tarifa },
    { id: 'pegaditos', text: `Dejá ${n.pegaditos} a menos de ${PEGADITO} cm`, of: n.pegaditos, count: (s) => s.pegaditos },
    { id: 'kiosco', text: 'Comprá algo en el kiosco', of: 1, count: (s) => s.kiosco },
    { id: 'desquite', text: 'Desquitate de uno que no te pagó', of: 1, count: (s) => s.desquites },
    { id: 'vidrios', text: n.vidrios > 1 ? `Limpiá los vidrios de ${n.vidrios} autos` : 'Limpiá los vidrios de un auto', of: n.vidrios, count: (s) => s.vidrios },
    { id: 'chupetines', text: `Vendé ${n.chupetines} chupetines`, of: n.chupetines, count: (s) => s.chupetines },
    { id: 'regalo', text: 'Conseguí un regalo para Yamila', of: 1, count: (s) => s.regalos },
    { id: 'botellas', text: `Juntá ${n.botellas} botellas de la vereda`, of: n.botellas, count: (s) => s.botellas },
    { id: 'saludo', text: 'Saludá al trapito de otra cuadra', of: 1, count: (s) => s.saludos },
    { id: 'cancha', text: 'Entrá a la Bombonera a ver el partido', of: 1, count: (s) => s.cancha },
  ]
}
const isOpen = (g: Goal, s: Stats): boolean => g.count(s) < g.of && !g.lost?.(s)
export const goalBonus = (b: Barrio, day: number): number => (day <= FIRST_DAYS ? 6000 : 9000) * b.mult

/** The last day that the player saw each thing. */
export type Memoria = Readonly<Record<string, number>>
/** What the player saw longest ago comes first, so a day does not repeat the day before. */
export const frescos = <T>(s: Save, list: readonly T[], id: (x: T) => string): T[] => [...list].sort((a, b) => (s.memoria?.[id(a)] ?? 0) - (s.memoria?.[id(b)] ?? 0))
export const marcar = (s: Save, ...ids: readonly string[]): Pick<Save, 'memoria'> => ({ memoria: { ...s.memoria, ...Object.fromEntries(ids.map((id) => [id, s.day])) } })
export const metaId = (g: { id: string }): string => `meta/${g.id}`

export interface Metas { day: number; hoy: readonly GoalId[]; pagas: readonly GoalId[] }
export const metasDe = (s: Save, rng: Rng, stats: Stats, can: (id: GoalId) => boolean): Metas => {
  if (s.metas?.day === s.day) return s.metas
  const open = frescos(s, shuffled(rng, goalsFor(s.day)), metaId).filter((g) => can(g.id) && (s.day > FIRST_DAYS || !NOT_AT_FIRST.includes(g.id)) && isOpen(g, stats))
  const price = open.find((g) => PRICE_GOALS.includes(g.id)) // one at most, or they fight each other
  const fair = open.filter((g) => g === price || !PRICE_GOALS.includes(g.id))
  const list = s.day === 1 ? [...fair.filter((g) => g.id === 'clavados'), ...fair.filter((g) => g.id !== 'clavados')] : fair
  const rank = (g: Goal) => (g.id === 'cancha' ? 0 : s.memoria?.[metaId(g)] === s.day - 1 ? 2 : 1)
  const walks = shuffled(rng, list.filter((g) => CHANGAS.includes(g.id))).sort((a, b) => rank(a) - rank(b)).slice(0, s.day === 1 ? 1 : CHANGAS_A_DAY)
  const work = list.filter((g) => !CHANGAS.includes(g.id)).slice(0, GOALS_A_DAY - walks.length)
  return { day: s.day, hoy: [...work, ...walks].map((g) => g.id), pagas: [] }
}

export const matchDay = (day: number): boolean => day % 3 === 0

interface CardOutcome { text: string; money: number }
export interface Card { title: string; text: string; options: { label: string; roll: (r: Rng) => CardOutcome }[] }

export const CARDS: Card[] = [
  { title: 'Tu primo Fabián', text: 'Consiguió veinte conos naranjas. No quiere decir de dónde.', options: [
    { label: 'Comprar dos', roll: (r) => (r() < 0.6 ? { text: 'Los revendiste a un arquitecto. Negoción.', money: 5 } : { text: 'Eran de la autopista. La autopista los quiere de vuelta.', money: -3 }) },
    { label: 'No preguntar', roll: () => ({ text: 'Sabia decisión. Fabián no atiende el teléfono desde el martes.', money: 0 }) } ] },
  { title: 'Un sobre en el piso', text: 'Se le cayó a la señora del auto gris. Está gordito.', options: [
    { label: 'Correr y devolverlo', roll: () => ({ text: 'Te abrazó, lloró y te dio propina. El barrio te mira distinto.', money: 4 }) },
    { label: 'Silbar bajito', roll: (r) => (r() < 0.5 ? { text: 'Eran cupones de descuento. Vencidos.', money: 0 } : { text: 'Había cámara. Ahora sos meme.', money: -4 }) } ] },
  { title: 'Emprendedor de vereda', text: 'Un pibe con chaleco te ofrece invertir en TrapiCoin.', options: [
    { label: 'Meter unos mangos', roll: (r) => (r() < 0.3 ? { text: 'Subió, vendiste y te hiciste el experto.', money: 10 } : { text: 'La página ahora es un blog de recetas.', money: -4 }) },
    { label: 'Ofrecerle un trapo', roll: () => ({ text: 'Lo contrataste un rato. Rindió bien.', money: 2 }) } ] },
  { title: 'El partido', text: 'En el bar pusieron una tele en la vereda. Juega la Selección.', options: [
    { label: 'Mirar cinco minutos', roll: (r) => (r() < 0.65 ? { text: 'Gol. Todos invitan. Volviste con plata y sin voz.', money: 4 } : { text: 'Alargue y penales. Perdiste la tarde entera.', money: -2 }) },
    { label: 'Seguir laburando', roll: () => ({ text: 'Calle vacía. Barriste la vereda y te dieron algo.', money: 1 }) } ] },
  { title: 'Paloma herida', text: 'Está parada arriba de tu cono. Te mira fijo.', options: [
    { label: 'Adoptarla', roll: () => ({ text: 'Se llama Marta. Los turistas pagan por la foto.', money: 4 }) },
    { label: 'Pedirle el cono', roll: () => ({ text: 'No te lo dio. Ganó Marta.', money: -1 }) } ] },
  { title: 'Encuesta en la calle', text: 'Un noticiero quiere tu opinión sobre la economía.', options: [
    { label: 'Hablar con el corazón', roll: (r) => (r() < 0.6 ? { text: 'Te hicieron remix. Cobraste derechos de autor.', money: 6 } : { text: 'Te subtitularon mal. Ahora sos candidato.', money: -2 }) },
    { label: 'Mandar saludos', roll: () => ({ text: 'Saludaste a tu vieja. Te mandó milanesas y unos mangos.', money: 2 }) } ] },
  { title: 'Asado en la cuadra', text: 'Los vecinos hacen un asado. Falta alguien que ponga el hielo.', options: [
    { label: 'Poner el hielo', roll: () => ({ text: 'Vacío, chorizo y un vecino que ahora te paga mensual.', money: 5 }) },
    { label: 'Caer con hambre', roll: (r) => (r() < 0.5 ? { text: 'Nadie dijo nada. Comiste por tres.', money: 1 } : { text: 'Te hicieron lavar la parrilla.', money: -1 }) } ] },
]

const RANKS: [number, string][] = [
  [0, 'Trapito raso'], [50_000, 'Dueño de media cuadra'], [250_000, 'Encargado de vereda'], [900_000, 'Gerente de cordón'],
  [2_500_000, 'CEO de la manzana'], [8_000_000, 'Magnate del trapo'], [20_000_000, 'Rey de la 9 de Julio'],
]
export const rankOf = (total: number) => RANKS.filter(([min]) => total >= min).at(-1)![1]

export const DAILY_CARS = 8
const DAILY_CRASH_CM = 200

export function dailyNumber(now: Date): number {
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(1, Math.round((day - Date.UTC(2026, 11, 22)) / 86_400_000) + 1)
}

export const HOT_MULT = 2 * Math.max(...BARRIOS.map((b) => b.mult))
export function zonaCaliente(s: Save, now: Date): BarrioId | null {
  if (s.owned.length < BARRIOS.length) return null
  return BARRIOS[(Math.floor(dailyNumber(now) / 7) * 3) % BARRIOS.length].id
}

export interface DailyResult { n: number; cms: (number | null)[] } // null = collision

export const dailyAverage = (cms: (number | null)[]) =>
  Math.round(cms.reduce<number>((a, c) => a + (c ?? DAILY_CRASH_CM), 0) / cms.length)

export const dailyGrid = (cms: (number | null)[]) =>
  cms.map((c) => (c === null ? '💥' : c <= 28 ? '🟩' : c <= 80 ? '🟨' : '🟥')).join('')

/** A call nobody answered today. You can call back from the phone. */
export interface Perdida { day: number; call: Llamado }
export const perdidasHoy = (s: Save): readonly Perdida[] => s.perdidas.filter((p) => p.day === s.day)
/** How each caller remembers the last car you brought. */
export type Clientes = Readonly<Record<string, 'bien' | 'mal'>>
/** The car you were driving, where it was. */
export interface Volante { x: number; z: number; heading: number; total: number; damage: number }
/** A mission you said yes to. After a reload it goes on from the search for the car, or at the wheel. */
export interface Pendiente { call: Llamado; slot: string; to: { x: number; z: number }; left?: number; volante?: Volante }
/** treat: the limo of day 1, null once it came. pitched: Rulo already got an answer. eventos: how many the day had. chorros: how many thieves. ataque: a corner that waits for your help. */
export interface Media { day: number; barrio: BarrioId; t: number; stats: Stats; encargo?: Pendiente; ataque?: Lugar; treat?: 'espera' | 'llega' | null; pitched?: boolean; eventos?: number; chorros?: number }
export type Grupo = 'musica' | 'voces' | 'efectos' | 'calle'
export type Volumen = Readonly<Record<Grupo, number>> // 0 to 1
export const VOLUMEN: Volumen = { musica: 1, voces: 1, efectos: 1, calle: 1 }
export type Leccion = 'guardado' | 'celu' | 'ofrecer' | 'ropa' | 'mapa'
export interface Tutorial { autos: number; vistas: readonly Leccion[] }
export interface Save {
  money: number
  total: number
  day: number
  best: number | null // cm
  self: Record<SelfUp, number>
  owned: BarrioId[]
  spots: Partial<Record<BarrioId, Record<SpotUp, number>>>
  daily: DailyResult | null
  desafios: readonly DailyResult[] // the last ones, newest first
  hazanas: readonly HazanaId[]
  muted: boolean
  volumen: Volumen
  ropa: RopaId[]
  puesta: Puesta
  cosas: CosaId[]
  botin: readonly BotinId[]
  novedad: number
  gracias: boolean // saw the thank-you note
  conocidos: readonly Conocido[]
  perdidas: readonly Perdida[]
  clientes: Clientes
  novia: Visita | null
  esquinas: readonly Esquina[]
  calma: number // days the police stay quiet
  bronca: boolean
  asado: number // last day with a barbecue
  suceso: number // last day with an attack or a police visit
  memoria?: Memoria
  visto: number // last real day, for the money made while away
  racha: number // real days in a row
  rulo: 'mañana' | 'llega' | null // Rulo asked for work on day 1 and starts on day 2
  tutorial: Tutorial | null
  fafafa: boolean
  fafa: boolean
  metas: Metas | null
  media: Media | null
}

export const NOVEDAD = 13

export const newSave = (): Save => ({
  money: 0, total: 0, day: 1, best: null,
  self: NO_SELF,
  owned: ['boca'], spots: {}, daily: null, desafios: [], hazanas: [], muted: false, volumen: VOLUMEN, ropa: [], puesta: {}, cosas: [], botin: [], novedad: NOVEDAD, gracias: false, conocidos: [], perdidas: [], clientes: {}, novia: null, esquinas: [], calma: 0, bronca: false, asado: 0, suceso: 0, visto: 0, racha: 0, rulo: null, fafafa: false, fafa: false, metas: null, tutorial: { autos: 0, vistas: [] }, media: null,
})

/** On day 1 nothing has started until the first car: a new player who reloads gets the normal start. */
export const aMedias = (s: Save): Media | null => s.media?.day === s.day && (s.day > 1 || s.media.stats.parked > 0) && s.owned.includes(s.media.barrio) ? s.media : null

export const NO_SELF: Record<SelfUp, number> = { trapo: 0, llantas: 0, labia: 0, mate: 0, silbato: 0 }
export const NO_SPOT: Record<SpotUp, number> = { conos: 0, parlante: 0, chori: 0, perro: 0 }
export const spotOf = (s: Save, id: BarrioId) => s.spots[id] ?? NO_SPOT
