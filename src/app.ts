import './look/patch'
import * as THREE from 'three'
import { line, loadCity, loadMap, loadStreet } from './assets'
import { createTraffic } from './cars/traffic'
import { createBuildings } from './city/buildings'
import { toMeters } from './city/city'
import { createElenco } from './city/hitos/elenco'
import { createHitos } from './city/hitos'
import { createStreets } from './city/streets'
import { createStreetLife } from './city/streetLife'
import { createTerrain } from './city/terrain'
import { createInput } from './core/input'
import type { Frame } from './core/types'
import type { PauseActions, SelfiePose } from './hud/types'
import { U } from './core/uniforms'
import { challengeUrl, download, drawCard, drawShot, shareNative, shiftText, toPng, tweetUrl } from './hud/card'
import { createFront } from './hud/front'
import { createHud } from './hud/hud'
import { keepPhoto } from './hud/scrapbook'
import { Carcel } from './carcel/carcel'
import { gapBridges } from './city/route'
import { Stadium } from './futbol/stadium'
import { VENUES } from './futbol/venues'
import { createLook } from './look/look'
import { ARENAS, mapOf } from './online/arenas'
import { createRoom } from './online/room'
import { type GameId, ROOM_URL } from './online/socket'
import { ARRIVALS } from './people/arrivals'
import { createCamera } from './people/camera'
import { farAway } from './people/correa'
import { createCrowd } from './people/crowd'
import type { PhotoPartner } from './people/types'
import { temporaryNear } from './people/solid'
import { createPlayer } from './people/player'
import { cuadraOf, doorstep } from './play/cuadra'
import { bought, createDetalles } from './play/detalles'
import { Daily } from './play/daily'
import { loadSave, takenOver, writeSave } from './play/save'
import { Shift } from './play/shift'
import { pause } from './play/job'
import { isNew, learn, practicing, skipped } from './play/tutorial'
import { count, countProgress, countReload, countVisit, watchReload } from './stats'
import type { World } from './play/world'
import { type Niveles, createPuesto } from './puesto/puesto'
import { type HazanaId, HAZANAS, logradas } from './hazanas'
import { type Lugar, type Novedad, type Orden, caja, mias, noche, ordenar, porNoche, premio, terminarDesafio, trapito, volver } from './imperio'
import { precioKiosco, producto } from './kiosco'
import { type RopaId, prenda, puedeIr, regaloDeNavidad, traba, vestirPara } from './ropa'
import {
  BARRIOS, type BarrioId, type Grupo, NO_SELF, NO_SPOT, SELF_UPS, SPOT_UPS, type SelfUp, type SpotUp,
  type Media, aMedias, barrioById, dailyAverage, dailyGrid, dailyNumber, matchDay, plata, rankOf, spotOf, upCost, zonaCaliente, NOVEDAD,
} from './rules'
import { type CosaId, abierta, cosa } from './ventas'
import type { Animo } from './sound/musica'
import { createSound } from './sound/sound'

const canvas = document.querySelector<HTMLCanvasElement>('#c')!
let save = loadSave()
let fresh: readonly HazanaId[] = [] // feats the day end has not told yet
const game = /^#(?:(copa-la-cuadra)(?:-([1-4])v\2)?|(el-ultimo-en-la-calle)(?:-([468]))?|(captura-el-trapo)(?:-([2-4])v\6)?)$/.exec(location.hash)
const teamSize = game?.[4] ? Number(game[4]) / 2 : Number(game?.[2] ?? game?.[6] ?? 2)
const gameId = (game?.[3] ?? game?.[5] ?? 'copa-la-cuadra') as GameId
const online = ROOM_URL && game
if (!online) countReload()
const retoRaw = Number(new URLSearchParams(location.search).get('reto'))
const reto = Number.isInteger(retoRaw) && retoRaw > 0 && retoRaw < 200 ? retoRaw : null

const GO_ON = 'trapitos-sigue'
function wantsToGoOn() {
  try { const on = sessionStorage.getItem(GO_ON) !== null; sessionStorage.removeItem(GO_ON); return on } catch { return false }
}
const goOn = wantsToGoOn()
const quick = import.meta.env.DEV && new URLSearchParams(location.search).has('rapido')
if (import.meta.env.DEV) Object.assign(window, { arenaMap: (id: BarrioId) => mapOf(city, ARENAS[id]!, (x, z, r) => [...streets.solids(x, z, r), ...hitos.trunks(x, z, r)]) })

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.15, 30_000)
const input = createInput(canvas)
const ui = document.querySelector<HTMLElement>('#ui')!
const front = createFront(ui)
const sound = createSound()
const got = { map: 0, street: 0 }
let silence = 0
const say = (text: string) => front.loading((got.map + got.street) * 0.3, text)
const report = (cut = false) => {
  clearTimeout(silence)
  if (got.map + got.street < 2) silence = window.setTimeout(say, 20_000, 'La conexión está muy lenta. Seguimos esperando')
  say(cut ? 'Un archivo no llegó. Probamos de nuevo' : got.street < 1 ? 'Estacionando los autos' : 'Despertando a Buenos Aires')
}
line.heard = report
report()
const cityFile = loadCity()
const street = loadStreet((f) => { got.street = f; report() })
const map = loadMap((f) => { got.map = f; report() })
map.catch(() => {})
const city = await cityFile.catch((e: unknown) => { front.loadFailed(e); throw e })
const hud = createHud(ui, city, front)
hud.mount(input)
await Promise.all([street, document.fonts.ready]).catch(hud.loadFailed) // the car signs are drawn with the font
const traffic = createTraffic(city)
await map.catch(hud.loadFailed)

const look = createLook(canvas, scene, camera)
canvas.addEventListener('webglcontextlost', loseImage)
const hitos = createHitos(city)
const terrain = createTerrain(city)
const streets = createStreets(city, hitos.skip, hitos.solids)
const buildings = createBuildings(city, hitos.skip, look.quality)
const rig = createCamera(camera, city)
const player = createPlayer(city, input, () => rig.yaw)
const crowd = createCrowd(city, streets.shelters)
traffic.dressWith((name) => crowd.baked(name))
const puesto = createPuesto(city, crowd, player)
const stadium = new Stadium(city, crowd)
const scenery = [terrain, hitos, streets, buildings]
const elenco = createElenco(crowd, sound)
const systems = [...scenery, traffic, crowd, player, puesto, stadium, elenco]
for (const s of systems) scene.add(s.root)
let carcel: Carcel | null = null
for (const s of [player, crowd, rig]) s.setObstacles((x, z, r) => [...traffic.boxesNear(x, z, r), ...streets.solids(x, z, r), ...hitos.trunks(x, z, r), ...puesto.boxes(x, z, r), ...temporaryNear(x, z, r), ...(carcel?.boxes(x, z, r) ?? [])])
player.setPeople(() => crowd.positions())
traffic.things = (x, z, r) => [...streets.solids(x, z, r).filter((b) => !b.loose), ...hitos.trunks(x, z, r), ...puesto.boxes(x, z, r), ...temporaryNear(x, z, r)]
traffic.onHonk = (c) => sound.play(c.plan.spec.kind === 'bus' ? 'bocinaBondi' : 'bocina', c)
traffic.onBump = (c, force) => {
  sound.play(force > 5 ? 'choque' : 'toque', c, Math.min(1, force / 10))
  if (force > 5 && player.mode === 'manejar') look.replay()
}

const world: World = {
  city, camera, look, traffic, player, crowd, rig, input, hud, sound, stadium,
  kiosks: streets.kiosks,
  streetName: (e) => streets.streetName(e),
  makeRoom: (stage) => streets.makeRoom(stage),
  goHome: () => void fly(3.4),
  get flying() { return mode === 'vuelo' },
  peek: () => void peek(),
  openKiosk,
  fightFor: (l, defending) => void fightFor(l, defending),
  slow(k, seconds) { slowly = { k, left: seconds } },
  chairAt: () => puesto.chairAt(),
  puesto,
  bark() { puesto.bark(); sound.play('ladrido', puesto.dogAt() ?? player.pos) },
  async jail(a) {
    mode = 'preso'
    const how = await carcel!.start(a)
    mode = 'juego'
    return how
  },
  get save() { return save },
  update(patch) {
    const rank = rankOf(save.total)
    save = { ...save, ...patch }
    const feats = logradas(save, new Date())
    if (feats.length) { save = { ...save, hazanas: [...save.hazanas, ...feats] }; fresh = [...fresh, ...feats] }
    if (!lost) {
      const kept = writeSave(save)
      if (kept === 'ajena') otherTab()
      else if (kept === 'falla' && mode === 'juego' && !warned) { warned = true; hud.shout('No se pudo guardar', 'mal', 'Este navegador no guarda la partida. Si cerrás, la perdés') }
      countProgress(save)
    }
    if (patch.owned || rankOf(save.total) !== rank) furnish()
  },
}

carcel = new Carcel(world, {
  build(root) { scene.add(root); void look.renderer.compileAsync(root, camera, scene) },
  snap: () => look.snap(),
  home() { const p = pose(here); player.teleport(p.x, p.z, p.heading) },
})
const jail = carcel
const streetLife = createStreetLife(world, buildings, streets)
scene.add(streetLife.root)
const detalles = createDetalles(world, puesto)

let room: ReturnType<typeof createRoom> | null = null
type Mode = 'titulo' | 'sala' | 'vuelo' | 'juego' | 'mapa' | 'panel' | 'cancha' | 'preso'
let mode: Mode = 'titulo'
const base = (): BarrioId => aMedias(save)?.barrio ?? save.owned.at(-1) ?? 'boca'
let here = base()
let shift: Shift | null = null
let daily: Daily | null = null
let resting = false
let warned = false
let elsewhere = false
let lost = false
const cuadras = new Map(BARRIOS.map((b) => [b.id, cuadraOf(city, b)]))
const center = toMeters(-58.378, -34.612)

const AHEAD = 13
const pose = (id: BarrioId) => doorstep(city, cuadras.get(id)!)
function furnish() {
  const c = cuadras.get(here)!
  const p = pose(here)
  puesto.set(c.edge, { x: p.x + Math.sin(p.heading) * AHEAD, z: p.z + Math.cos(p.heading) * AHEAD }, spotOf(save, here) as Niveles, c.slots, { save, here })
}
const landing = () => shift?.wheel ?? pose(here)
function place(id: BarrioId, slowly = false) { sound.place(id); furnish(); const p = landing(); player.teleport(p.x, p.z, p.heading); return dress(slowly) }
const dress = (slowly = false) => { const { trapo, llantas } = daily ? NO_SELF : save.self; return player.setGear(trapo, llantas, save.puesta, slowly) }

function showTitle() {
  mode = 'titulo'
  look.env.hours = 18.35
  look.env.weather = 'claro'
  rig.sky(center, 900)
  hud.title(true, save, reto, { play: begin, daily: openDaily, credits: () => hud.credits(), updates: () => hud.updates(), mute: toggleMute })
}
function joinRoom() {
  mode = 'sala'
  front.hide()
  const inPark = gameId === 'captura-el-trapo'
  for (const s of [puesto, elenco, streetLife]) s.root.visible = false
  stadium.root.visible = inPark
  player.setObstacles((x, z, r) => inPark ? [...streets.solids(x, z, r), ...hitos.trunks(x, z, r), ...temporaryNear(x, z, r)] : streets.solids(x, z, r))
  player.setPeople(() => [])
  player.mode = 'libre'
  player.tired = false
  player.stand(null)
  player.face(null)
  rig.foe = rig.stage = null
  look.env.hours = 16
  f.dt = 1 / 30
  while (!rig.still) rig.update(f, input.look)
  room = createRoom(world, ui, toScreen, gameId, teamSize, openRoomPause)
  scene.add(room.root)
}
function go() { count('juega'); void enter(() => startShift()).then(collect) }
function begin() { if (isNew(save)) welcome(go); else go() }
function collect() {
  const before = save.money
  world.update(caja(save, dailyNumber(new Date())))
  const made = save.money - before
  if (!made) return
  count('caja')
  sound.play('billete')
  const [first] = mias(save)
  hud.say(first ? trapito(first.quien).name : 'Los vecinos', `${first ? 'Jefe, mientras no estabas juntamos' : 'Volviste. Te guardamos'} ${plata(made)}. ${save.racha > 1 ? `Racha de ${save.racha} días.` : 'Es tu parte.'}`, 6)
}
function welcome(then: () => void) {
  hud.welcome({
    start() { hud.close(); then() },
    skip() { hud.close(); skipTutorial(skipped(save)); then() },
  })
}
function skipTutorial(tutorial: ReturnType<typeof skipped> = null) { count('salta-tutorial'); world.update({ tutorial }) }
/** Another tab saved after this one: this one stops, so it can not write over it. */
function otherTab() {
  if (elsewhere || lost || room) return
  elsewhere = true
  sound.setMuted(true)
  void hud.choice('Abierto en otra pestaña', 'El juego sigue en la otra pestaña. Si jugás acá, arranca de lo último que se guardó.', ['Jugar acá']).then(() => location.reload())
}
function toggleMute() { world.update({ muted: !save.muted }); sound.setMuted(save.muted) }

async function fly(seconds: number, via?: (typeof ARRIVALS)[BarrioId]) {
  mode = 'vuelo'
  const dressed = place(here, true).catch((e) => console.error('Sin ropa', e))
  const { x, z, heading } = landing()
  crowd.landing = { x: x - Math.sin(heading) * 2, z: z - Math.cos(heading) * 2 }
  if (!quick) await rig.dive(player, seconds, shift?.wheel ? undefined : via)
  await dressed
  crowd.landing = null
  if (mode !== 'vuelo') return
  rig.follow(player)
  player.mode = 'libre'
  mode = 'juego'
}

async function enter(begin: () => void) {
  if (mode === 'vuelo') return
  mode = 'vuelo'
  watchReload()
  const gift = regaloDeNavidad(save, new Date())
  if (gift) world.update(gift)
  hud.title(false, save, reto, { play() {}, daily() {}, credits() {}, updates() {}, mute() {} })
  begin()
  sound.play('vuelo')
  await fly(7.5, ARRIVALS[here])
  if (!gift) return
  sound.play('ropa')
  hud.shout('¡Feliz Navidad!', 'bien', 'Te regalamos un gorro. Es tuyo para siempre.')
}

function startShift(carried?: Media) { if (save.day === 2) count('arranca-2'); daily = null; shift = new Shift(world, cuadras.get(here)!, BARRIOS.findIndex((b) => b.id === here), () => void endShift(), carried) }

async function photo() { try { return await look.capture() } catch (e) { console.warn('Sin foto', e); return null } }

const headline = ({ que, quien, barrio }: Novedad): string => {
  const { name } = trapito(quien)
  return que === 'traicion' ? `${name} te traicionó. Se llevó plata y la esquina de ${barrioById(barrio).name}.` : `La policía se llevó a ${name}.`
}
function tellFeat(): string | undefined {
  if (fresh.length > 2) {
    const n = fresh.length
    fresh = []
    return `${n} hazañas nuevas. Están en el Álbum del celu.`
  }
  const [id, ...rest] = fresh
  fresh = rest
  return id && `Hazaña nueva: ${HAZANAS.find((z) => z.id === id)!.text}`
}
async function endShift() {
  const s = shift!
  mode = 'panel'
  resting = true
  player.mode = 'quieto'
  const best = Number.isFinite(s.stats.best) ? s.stats.best : null
  const night = noche(save, Math.random)
  world.update({ ...night.patch, day: save.day + 1, best: best !== null && (save.best === null || best < save.best) ? best : save.best })
  const b = s.home.barrio
  const earned = Math.max(0, s.stats.earned)
  const restore = rig.selfie(player)
  framing = best !== null ? 'selfiePulgar' : 'selfieFuerza'
  await pause(450)
  const card = await drawCard(await photo(), { headline: best ? `Mi mejor auto en ${b.name}` : `Un día difícil en ${b.name}`, big: best ? `${best} cm` : s.stats.crashes ? '¡Crunch!' : 'Siesta', sub: `${plata(earned)} en un día · ${rankOf(save.total)}`, foot: '¿Lo dejás más cerca?' })
  framing = undefined
  keepPhoto(card)
  const text = shiftText(earned, s.stats.best, b.name)
  const today = dailyNumber(new Date())
  const back = volver(save, today)
  const hot = zonaCaliente(save, new Date())
  const leave = () => { resting = false; hud.close(); restore(); s.quit() }
  const news = night.pasó.length ? night.pasó.map(headline) : [
    save.rulo === 'llega' ? `Mañana arranca Rulo. Te da ${plata(porNoche(save))} por noche.` : tellFeat()
      ?? (VENUES[b.id] && matchDay(save.day) ? `Mañana hay partido en ${b.name}. Se paga más.` : null)
      ?? (save.day === 2 && save.conocidos.length ? 'Mañana vuelve alguien que te conoce.' : null)
      ?? (hot ? `Zona caliente hasta el domingo: ${barrioById(hot).name}. Pagan el doble que en El Obelisco.` : back),
  ].filter((line) => line !== null)
  hud.dayEnd({ stats: s.stats, day: save.day - 1, night: night.total, news, card }, {
    share: () => share(card, text, best), tweet: () => void open(tweetUrl(text, challengeUrl(best)), '_blank', 'noopener'),
    daily: save.daily?.n === today ? undefined : () => { leave(); shift = null; here = base(); showTitle(); openDaily() },
    next() { leave(); startShift(); player.mode = 'libre'; mode = 'juego'; collect() },
  })
}

async function share(card: HTMLCanvasElement, text: string, cm: number | null): Promise<string> {
  try { return { shared: 'Compartido', saved: 'Foto guardada', cancelled: 'Compartir foto' }[await shareNative(card, text, challengeUrl(cm))] }
  catch (e) { console.error('Falló compartir', e); return 'No se pudo. Probá de nuevo' }
}

function openDaily() {
  const n = dailyNumber(new Date())
  if (save.daily?.n === n) return void showDaily(n, save.daily.cms)
  hud.daily({ n, cms: null, card: null, prize: premio(save, n), past: save.desafios }, { start() { hud.close(); here = BARRIOS[n % BARRIOS.length].id; void enter(() => { shift = null; daily = new Daily(world, n, cuadras.get(here)!, () => void endDaily()) }).then(collect) }, share: async () => '', tweet() {}, close: () => hud.close() })
}
async function endDaily() {
  const d = daily!
  mode = 'panel'
  resting = true
  const prize = premio(save, d.n)
  world.update(terminarDesafio(save, { n: d.n, cms: [...d.cms] }))
  if (elsewhere) return
  if (prize) sound.play('billete')
  await showDaily(d.n, save.daily?.n === d.n ? save.daily.cms : [...d.cms], prize)
}
async function showDaily(n: number, cms: (number | null)[], prize = 0) {
  const avg = dailyAverage(cms)
  const grid = dailyGrid(cms)
  const card = await drawCard(await photo(), { headline: `Desafío del día ${n} · ${BARRIOS[n % BARRIOS.length].name}`, big: `${avg} cm`, sub: '', cms, foot: 'Promedio de 8 autos. ¿Me ganás?' })
  const text = `Trapitos, desafío ${n}\n${grid}\nPromedio: ${avg} cm`
  hud.daily({ n, cms, card, prize, past: save.desafios }, { start() {}, share: () => share(card, text, null), tweet: () => void open(tweetUrl(text, challengeUrl(null)), '_blank', 'noopener'), close() { resting = false; hud.close(); if (daily) { daily.quit(); daily = null; here = base(); showTitle() } } })
}

let shopping: BarrioId | null = null
function openMap() {
  if (daily || shift?.duel || player.mode !== 'libre') return
  if (shift?.lesson === 'mapa') world.update(learn(save, 'mapa'))
  mode = 'mapa'
  if (!shopping) { sound.play('whoosh'); rig.sky(center, 2600) }
  const phone = (id: BarrioId, app: 'ropa' | 'gente') => { hud.cityMap(save, null); shopping = id; openPhone(app) }
  const actions: NonNullable<Parameters<typeof hud.cityMap>[1]> = { select: () => sound.play('uiTap'), travel: (id) => void travel(id), shop: (id) => phone(id, 'ropa'), crew: (id) => phone(id, 'gente'), close: closeMap, here, at: shopping ?? undefined }
  hud.cityMap(save, actions)
  shopping = null
}
async function closeMap() { sound.play('whoosh'); hud.cityMap(save, null); await rig.dive(player, 3); rig.follow(player); mode = 'juego' }
async function travel(id: BarrioId) {
  if (!puedeIr(save, id)) { sound.play('mal'); hud.say('', traba(save, id)!, 3); return }
  if (!(await goTo(id))) return
  if (!save.owned.includes(id)) conquer(id)
}
async function goTo(id: BarrioId): Promise<boolean> {
  if (shift?.onMission && await hud.choice('¿Dejás la misión?', 'Si te vas a otro barrio, la perdés.', ['Dejarla', 'Quedarme']) === 1) return false
  hud.cityMap(save, null)
  const half = shift ? { ...shift.media, encargo: undefined } : undefined
  shift?.quit()
  here = id
  // A place that is not yours yet can not keep the day: until you win it, a reload goes home.
  world.update({ puesta: vestirPara(save, id), media: half ? { ...half, barrio: save.owned.includes(id) ? id : save.owned.at(-1)! } : null })
  startShift(half)
  await fly(7.5, ARRIVALS[here])
  return true
}
async function fightFor(l: Lugar, defending: boolean): Promise<boolean> {
  if (l.barrio !== here && !(await goTo(l.barrio))) return false
  shift!.takeOn(l, defending)
  return true
}
function order(o: Orden) {
  const patch = ordenar(save, o)
  if (!patch) return sound.play('mal')
  world.update(patch)
  if (o.que === 'contratar') count('contrata')
  sound.play(o.que === 'trato' ? 'uiTap' : o.que === 'echar' ? 'mal' : 'compra')
  openPhone()
}
function conquer(id: BarrioId) {
  const b = barrioById(id)
  shift!.challenge((won) => {
    if (won) {
      world.update({ money: save.money - b.cost, owned: [...save.owned, id] })
      sound.play('conquista')
      rig.conquer()
      hud.shout(b.name, 'bien', 'La cuadra es tuya')
      return
    }
    void hud.choice('Te sacaron a trapazos', `${b.name} sigue teniendo dueño. Por ahora.`, ['Revancha', 'Volver a mi barrio']).then((i) => { if (i === 0) conquer(id); else void travel(save.owned.at(-1) ?? 'boca') })
  })
}
function openPhone(app?: 'ropa' | 'gente') {
  if (daily || shift?.duel || player.mode !== 'libre') return
  if (mode !== 'panel') sound.play('uiAbrir')
  const lesson = mode === 'juego' ? shift!.lesson : null
  const taught = lesson === 'celu' || lesson === 'ropa' ? lesson : null
  if (taught) world.update(learn(save, taught))
  mode = 'panel'
  const b = barrioById(here)
  hud.phone(save, b, {
    buy(group, id) {
      if (group === 'ropa' || group === 'cosa') {
        const item = group === 'ropa' ? prenda(id as RopaId) : cosa(id as CosaId)
        const has = group === 'ropa' ? save.ropa.includes(id as RopaId) : save.cosas.includes(id as CosaId)
        if (has || save.money < item.cost || ('barrios' in item && !abierta(save, item))) return sound.play('mal')
        const money = save.money - item.cost
        world.update('zona' in item ? { money, ropa: [...save.ropa, item.id], puesta: { ...save.puesta, [item.zona]: item.id } } : { money, cosas: [...save.cosas, item.id] })
        dress()
        sound.play('zona' in item ? 'ropa' : 'compra')
        if (!('zona' in item)) sound.play(`cosa/${item.id}`, undefined, undefined, 0.35)
        return openPhone()
      }
      const self = group === 'self'
      const up = (self ? SELF_UPS : SPOT_UPS).find((u) => u.id === id)!
      const spot = spotOf(save, b.id)
      const lvl = self ? save.self[id as SelfUp] : spot[id as SpotUp]
      const cost = upCost(up, lvl, self ? 1 : b.mult)
      if (lvl >= up.levels.length || save.money < cost) return sound.play('mal')
      const money = save.money - cost
      world.update(self ? { money, self: { ...save.self, [id]: lvl + 1 } } : { money, spots: { ...save.spots, [b.id]: { ...NO_SPOT, ...spot, [id]: lvl + 1 } } })
      dress()
      furnish()
      sound.play('compra')
      bought(world, id as SelfUp | SpotUp, lvl + 1)
      openPhone()
    },
    wear(id) {
      const { zona } = prenda(id)
      world.update({ puesta: { ...save.puesta, [zona]: save.puesta[zona] === id ? undefined : id } })
      dress()
      sound.play('ropa')
      openPhone()
    },
    order,
    fight(l) {
      hud.close()
      const above = !!shopping
      shopping = null
      if (l.barrio !== here || !above) { mode = 'juego'; return void fightFor(l, false).then((went) => { if (!went && above) closeMap() }) }
      mode = 'mapa'
      void rig.dive(player, 3).then(() => { rig.follow(player); mode = 'juego'; void fightFor(l, false) })
    },
    call(c) {
      hud.close()
      const above = !!shopping
      shopping = null
      if (!above) { mode = 'juego'; return shift!.callBack(c) }
      mode = 'mapa'
      void closeMap().then(() => shift?.callBack(c))
    },
    map() { hud.close(); openMap() },
    photo() { hud.close(); openPhoto() },
    close() { sound.play('uiCerrar'); hud.close(); if (shopping) openMap(); else mode = 'juego' },
  }, app ?? (taught === 'celu' ? 'cosa' : taught ?? undefined))
}
function openKiosk() {
  if (mode !== 'panel') sound.play('uiAbrir')
  mode = 'panel'
  const barrio = barrioById(here)
  hud.kiosco({ money: save.money, energy: shift!.energia.level, barrio }, {
    buy(id) {
      const p = producto(id)
      const cost = precioKiosco(p, barrio)
      if (save.money < cost) return sound.play('mal')
      world.update({ money: save.money - cost })
      shift!.consume(p)
      sound.play('compra')
      openKiosk()
    },
    close() { sound.play('uiCerrar'); hud.close(); mode = 'juego' },
  })
}
let partner: PhotoPartner | null = null
let framing: SelfiePose | null | undefined
function openPhoto() {
  mode = 'panel'
  framing = null
  let restore: (() => void) | undefined
  rig.free(true)
  hud.photo(true, {
    selfie: shopping || player.mode === 'manejar' ? undefined : (pose, guest = null) => {
      partner = guest
      if (pose && !framing) restore = rig.selfie(player)
      if (!pose) { restore?.(); restore = undefined; rig.free(true) }
      framing = pose
    },
    shoot: () => void takeShot(),
    close() {
      partner = null
      framing = undefined
      hud.photo(false, { shoot() {}, close() {} })
      restore?.()
      rig.free(false)
      if (shopping) return openMap()
      mode = 'juego'
    },
  })
}
async function takeShot() {
  const guest = partner
  sound.play('obturador')
  const taken = await photo()
  if (!taken || hud.open) return
  const place = BARRIOS.find((b) => b.id === here)!.name
  const card = await drawShot(taken, framing ? 'Selfie de trapito en' : 'Trapitos en', place)
  if (framing === undefined) return
  keepPhoto(card)
  if (guest === 'ayudante') shift?.caughtOnCamera()
  const text = framing ? `Mi selfie de trapito en ${place}.` : `Una foto de ${place} en Trapitos.`
  const png = await toPng(card)
  hud.shot(card, {
    share: () => share(card, text, null),
    async tweet() {
      const copied = await navigator.clipboard?.write([new ClipboardItem({ 'image/png': png })]).then(() => true, () => false) ?? false
      if (!copied) download(png)
      open(tweetUrl(text, challengeUrl(null)), '_blank', 'noopener')
      return copied
    },
    save: () => download(png),
    again: () => hud.close(),
  })
}

const PEEK_SECONDS = 24
let peeking: number | null = null
async function peek() {
  mode = 'vuelo'
  player.mode = 'quieto'
  peeking = PEEK_SECONDS
  sound.play('whoosh')
  await rig.watch(stadium)
  mode = 'cancha'
}
async function leavePeek() {
  if (mode !== 'cancha') return
  mode = 'vuelo'
  hud.tele(null)
  sound.play('whoosh')
  await rig.leave(player)
  rig.follow(player)
  player.mode = 'libre'
  peeking = null
  mode = 'juego'
}

/** The city keeps no copy in memory (core/device.ts), so only a reload draws it again. After this nothing is saved. */
function loseImage() {
  if (lost) return
  const playing = !!shift
  keepDay()
  lost = true
  mode = 'panel'
  input.enabled = false
  sound.setMuted(true)
  look.renderer.setAnimationLoop(null)
  front.lost(() => {
    try { if (playing) sessionStorage.setItem(GO_ON, '1') } catch (e) { console.warn('Vuelve al inicio', e) }
    location.reload()
  })
}

function pauseWith(rest: Pick<PauseActions, 'resume' | 'title' | 'credits' | 'tutorial' | 'online'>) {
  sound.play('uiAbrir')
  hud.pause({
    get volume() { return save.volumen },
    tune(g, v, done) {
      sound.setVolume(g, v)
      if (!done) return
      world.update({ volumen: { ...save.volumen, [g]: v } })
      if (g === 'voces') sound.play('dale')
      if (g === 'efectos') sound.play('moneda')
    },
    muted: save.muted, mute() { toggleMute(); return save.muted },
    ...rest,
  })
}
function openRoomPause() {
  pauseWith({ online: gameId, credits() {}, resume() { sound.play('uiCerrar'); hud.pause(null) }, title: () => room!.leave() })
}
function openPause() {
  const back = mode
  mode = 'panel'
  pauseWith({
    credits: () => hud.credits(),
    resume() { sound.play('uiCerrar'); hud.pause(null); mode = back },
    tutorial: daily || back === 'preso' ? undefined : {
      active: practicing(save),
      toggle() {
        const back = () => { mode = 'juego' }
        if (practicing(save)) { skipTutorial(); return back() }
        count('repite-tutorial')
        world.update({ tutorial: { autos: 0, vistas: [] } })
        welcome(back)
      },
    },
    title() {
      hud.pause(null)
      shift?.keep()
      shift?.quit()
      daily?.quit()
      jail.quit()
      hud.close()
      shift = daily = null
      here = base()
      showTitle()
    },
  })
}

const v = new THREE.Vector3()
function toScreen(x: number, y: number, z: number) {
  v.set(x, y, z).project(camera)
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, behind: v.z > 1, visible: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }
}
const f: Frame = { dt: 0, t: 0, camera, focus: new THREE.Vector3(center.x, 0, center.z), altitude: 900, quality: look.quality }

const CALM_AGAIN = 150
let warnedFar = false
function warnFar() {
  const home = cuadras.get(here)!
  if (warnedFar) { warnedFar = farAway(home, player.pos, CALM_AGAIN); return }
  if (player.mode !== 'libre' || !farAway(home, player.pos)) return
  warnedFar = true
  hud.say('Una vecina', 'Hasta acá, trapito. Tu cuadra queda para el otro lado.', 5)
}

let shown = true
let before: Mode = mode
let slowly = { k: 1, left: 0 }
function step(real: number) {
  const dt = slowly.left > 0 ? real * slowly.k : real
  slowly.left -= real
  const played = mode === 'juego' || mode === 'preso'
  if (shown !== played) hud.visible((shown = played))
  input.viewing = mode === 'cancha' || (framing !== undefined && !hud.open)
  input.enabled = (room?.ready || mode === 'juego' || (mode === 'preso' && jail.playing)) && !hud.open
  if (framing) player.gesture(framing)
  f.dt = dt
  f.t += dt
  f.quality = look.quality
  U.uTime.value = f.t
  if (covered()) late = true
  if (late && mode !== 'vuelo' && mode !== 'cancha' && !(mode === 'mapa' && !rig.still) && !(mode === 'juego' && hud.open)) { late = false; interrupt() }
  player.home = mode === 'juego' ? cuadras.get(here)! : null
  if (mode === 'juego') {
    warnFar()
    if (!shift?.job?.choosingPrice) {
      if (player.sitting && (input.pressed('mapa') || input.pressed('telefono'))) shift?.standUp()
      if (input.pressed('mapa')) openMap()
      else if (input.pressed('telefono')) openPhone()
      else if (before === 'juego' && input.pressed('pausa')) openPause()
    }
    if (mode === 'juego' && !covered()) (shift ?? daily)?.update(f)
  }
  if (mode === 'preso' && jail.playing && before === 'preso' && input.pressed('pausa')) openPause()
  if (mode === 'preso' && !covered()) jail.update(f)
  if (peeking !== null) {
    peeking -= dt
    shift!.matchday!.update(dt)
    const { score, match, venue, rivalGoal } = shift!.matchday!
    if (mode === 'cancha' && score) hud.tele({ score, inside: venue.inside, goal: match!.goal === null ? null : match!.goal ? rivalGoal : '¡GOOOOL!' }, () => void leavePeek())
    if (peeking < 0) void leavePeek()
  }
  rig.partner = framing ? partner : null
  rig.update(f, input.look)
  look.setFocus(rig.focus)
  look.record(mode === 'juego' && (player.mode === 'guiar' || player.mode === 'manejar'), mode === 'juego')
  f.altitude = camera.position.y
  if (f.altitude > 60) {
    camera.getWorldDirection(v)
    const k = Math.min(4000, f.altitude / Math.max(0.15, -v.y))
    f.focus.set(camera.position.x + v.x * k, 0, camera.position.z + v.z * k)
  } else f.focus.set(player.pos.x, 0, player.pos.z)
  U.uReveal.value.set(player.pos.x, player.pos.y + 1.2, player.pos.z, (room?.ready || mode === 'juego') && player.mode !== 'manejar' && !rig.stage?.at && !rig.filming ? 1 : 0)
  if (room) {
    if (room.ready && !hud.open && input.pressed('pausa')) openRoomPause()
    for (const s of scenery) s.update(f)
    room.update(f)
    if (stadium.root.visible) stadium.update(f)
    look.setGlows([...streets.glows(), ...buildings.glows(), ...hitos.glows()])
    sound.update(dt, { x: camera.position.x, z: camera.position.z, yaw: rig.yaw }, room.engines, { hours: look.env.hours, rain: 0, altitude: f.altitude, crowd: 0, tension: room.tension, match: 0 })
    sound.music('calle')
    input.end()
    return
  }
  traffic.setPedestrians([...crowd.positions(), player.pos])
  crowd.guestPose = rig.guestPose
  crowd.street(traffic.cars, rig.foe, !!framing, look.env.weather === 'lluvia', partner, save.total)
  for (const s of jail.inside ? [crowd, player] : systems) s.update(f)
  if (!jail.inside) {
    detalles.update(mode === 'juego' ? dt : 0, U.uPower.value > 0.5)
    streetLife.update(f, !!shift?.duel, !!shift?.heat.stars)
  }
  look.setGlows(jail.inside ? jail.glows : [...streets.glows(), ...buildings.glows(), ...hitos.glows(), ...puesto.glows(), ...traffic.glows()])
  sound.update(dt, { x: camera.position.x, z: camera.position.z, yaw: rig.yaw }, jail.inside ? [] : emitters(), { indoors: jail.inside, hours: look.env.hours, rain: look.env.weather === 'lluvia' ? look.env.wet : 0, altitude: f.altitude, crowd: crowd.positions().length / 45, tension: shift?.tension ?? 0, match: (shift?.matchday?.noise ?? 0) * (0.3 + 0.7 * Math.max(0, 1 - stadium.far(camera.position) / 260)), menu: (mode === 'panel' && !resting && !shopping) || U.uMareo.value.x > 0.3 })
  const now = mood()
  if (now) sound.music(now)
  if (mode === 'juego') play()
  else if (mode === 'preso') { hud.set(jail.hud()); hud.minimap(player.pos, 0, []); hud.markers([]) }
  if (mode === 'mapa') hud.placeBarrios((id) => { const c = cuadras.get(id)!; return toScreen(c.x, 40, c.z) })
  input.end()
  before = mode
}
function mood(): Animo | null {
  if (mode === 'titulo') return 'titulo'
  if (resting) return 'cierre'
  if (mode === 'mapa' || shopping) return 'mapa'
  if (mode === 'preso') return jail.inside ? 'sigilo' : 'persecucion'
  if (mode !== 'juego') return null
  return shift?.mood ?? (look.env.night > 0.5 ? 'noche' : 'calle')
}
function play() {
  const run = shift ?? daily
  if (!run) return
  hud.set({ ...run.hud(), phoneless: !!daily || player.mode === 'manejar' })
  hud.lesson(shift?.lesson ?? null)
  hud.minimap(player.pos, rig.yaw, run.blips, shift?.route)
  hud.markers(run.blips.map((b, i) => ({ ...toScreen(b.x, 2.6, b.z), kind: b.kind, id: `${b.kind}${i}`, dist: Math.hypot(b.x - player.pos.x, b.z - player.pos.z) })))
}
const emitters = () => traffic.cars.filter((c) => !['estacionado', 'guiado', 'manejado'].includes(c.state)).map((c) => ({ id: c.id, x: c.x, z: c.z, speed: c.speed, kind: c.plan.spec.kind === 'bus' ? 'bondi' as const : 'auto' as const }))

const unlock = () => sound.unlock()
addEventListener('pointerdown', unlock, { capture: true })
addEventListener('keydown', unlock, { capture: true })
const hurry = (e: Event) => {
  if ((e as KeyboardEvent).repeat) return
  if (mode === 'vuelo' || (room && !room.ready)) rig.hurry()
  if (mode === 'preso' && !hud.open) jail.skip()
}
addEventListener('pointerdown', hurry)
addEventListener('keydown', hurry)
const covered = () => !!(window.frameElement as HTMLElement | null)?.inert
let late = false
function interrupt() { if ((mode === 'juego' || (mode === 'preso' && jail.playing)) && !hud.open) openPause() }
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); look.resize(innerWidth, innerHeight)
  if (mode === 'vuelo' && rig.still) look.render(f) // a new size clears the picture, and the loop does not draw now
}
addEventListener('resize', resize)
// Chrome uses the first Esc to release the mouse: that is also a pause.
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) return; if (room?.ready && !hud.open) openRoomPause(); else interrupt() })
const keepDay = () => { if (!takenOver()) shift?.keep() }
document.addEventListener('visibilitychange', () => { if (document.hidden) keepDay() })
addEventListener('pagehide', keepDay)
resize()
sound.setMuted(save.muted)
for (const g of Object.keys(save.volumen) as Grupo[]) sound.setVolume(g, save.volumen[g])
place(here)
/** With the player's street and the sky already in the scene all shaders get built: afterwards nothing stutters. */
async function warm() {
  gapBridges(city)
  const soon = () => new Promise((r) => setTimeout(r))
  rig.follow(player)
  for (let i = 0; i < 90; i++) { step(1 / 30); if (i % 6 === 0) { hud.loading(0.6 + i / 900, 'Barriendo la vereda'); await soon() } }
  if (quick) return showTitle()
  await look.prepare((k) => hud.loading(0.7 + k * 0.25, 'Prendiendo los faroles'))
  await look.tune(() => { step(1 / 60); look.render(f) })
  showTitle()
  for (let i = 0; i < 40; i++) { step(1 / 60); if (i % 8 === 0) await soon() }
  await look.prepare((k) => hud.loading(0.95 + k * 0.05, 'Prendiendo los faroles'))
}
await warm()
hud.loading(1, '')
line.heard = () => {} // or a late file brings the loading screen back
if (online) {
  joinRoom()
  void traffic.loadLate(['limo'])
} else {
  countVisit(save)
  void traffic.loadLate()
  if (goOn || quick) go()
  else if (!save.gracias) {
    hud.thanks()
    world.update({ gracias: true })
  } else if (save.total > 0 && save.novedad < NOVEDAD) {
    hud.news({ play() { hud.close(); begin() }, close: () => hud.close() })
    world.update({ novedad: NOVEDAD })
  }
}

addEventListener('storage', () => { if (!room && takenOver()) otherTab() })

const MENU_GAP = 1000 / 30 - 4 // ms, a bit less than a frame at 30 so that 60 and 120 Hz screens hit it
let last = performance.now()
if (!lost) look.renderer.setAnimationLoop((now) => {
  if (elsewhere) return
  if (mode === 'vuelo' && rig.still) return // the search for the path gets all the time, and the last picture stays
  const slow = covered() || ((mode === 'titulo' || mode === 'mapa' || hud.open) && rig.still)
  if (slow && now - last < MENU_GAP) return
  if (slow) look.adaptive.hold(now) // these gaps do not mean a slow device
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000) // the first frame can carry a time from before `last`
  last = now
  step(dt)
  if (!covered()) look.render(f)
})
if (import.meta.env.DEV) Object.assign(window, { ready: true, T: { world, step, f, get mode() { return mode }, get shift() { return shift }, get daily() { return daily }, enter, startShift, systems, scene, hud, look, travel } })
