import { h } from './dom'
import type { Sheets } from './sheet'

const PICS = import.meta.glob<string>('./updates/*.webp', { eager: true, query: '?url', import: 'default' })

interface Update { pic: string; name: string; what: readonly string[] }

/** Newest first. Each update adds one entry here and its picture in src/hud/updates (640x300). */
const UPDATES: readonly Update[] = [
  { pic: 'manos', name: 'Ahora lo hacés vos', what: ['Limpiá el vidrio con la esponja y el secador. Dales el chupetín del color que piden.', '¿No te pagan? Rayá el auto, rompé el vidrio o desinflá las gomas con tus propias manos.', 'En tu esquina, hacé los choris, buscá la cumbia, rascá al perro, guardá un lugar con los conos y cebá mate.', 'Si te dicen que no, convencelos. Y si ves un chorro lejos, tocá el silbato.'] },
  { pic: 'preso', name: 'Terminaste en cana', what: ['Desde el día dos, si te agarran con tres estrellas, terminás en la comisaría.', 'Para salir pagás la fianza, llamás a alguien de tu banda o dormís ahí y perdés el resto del día.', 'O jugale un truco a El Tuerto. Si ganás, salís gratis. Si perdés, la fianza sube.', 'Cuando te para la policía, ahora también podés salir corriendo o culpar a otro trapito.'] },
  { pic: 'llamadas', name: 'Te suena el celu', what: ['¿No llegaste a atender? La llamada queda en el celu, en Llamadas. Devolvela antes de que termine el día.', 'Los que te llaman se acuerdan de vos. Si el auto vuelve sano, pagan más. Si vuelve roto, pagan menos.', 'Si recargás la página en plena misión, seguís al volante.', 'En Android, tu celu de verdad vibra cuando te llaman.'] },
  { pic: 'comisario', name: 'Llegó el comisario', what: ['Desde el día dos, el comisario te pide plata. Tengas gente o no.', 'Si pagás, la policía no molesta por unos días. También podés regatear.', 'Si no le das nada, te manda un patrullero.'] },
  { pic: 'fafafa', name: 'El Fafa anda por la cuadra', what: ['A veces pasa caminando. A veces para con el auto. La primera va de regalo.', 'Se te mueve todo y los autos no te entienden, pero las propinas pagan 50% más.', 'Idea de @fenixmultiverse y @fer.tora23, en los comentarios.'] },
  { pic: 'acostado', name: 'Acostá el celular', what: ['En el celular, Trapitos ahora se juega de costado. Ves más calle.', 'Un botón nuevo revolea el trapo cuando quieras, como en la compu.', 'También ves la hora y la barra de energía.'] },
  { pic: 'kiosco', name: 'Abrió el kiosco', what: ['Correr cansa. Sin energía no corrés.', 'Buscá el kiosco de tu cuadra y comprá algo: Speed, fernandito, un sánguche de mortadela.', 'Lo pidieron ustedes en los comentarios. Sus nombres están en el kiosco.'] },
  { pic: 'volver', name: 'Volvé mañana', what: ['Cada día que volvés al juego, el barrio te guarda plata. Días seguidos, más plata.', 'Si cerrás el juego a mitad del día, seguís desde el último auto.', 'El desafío del día también se juega desde el cierre del día.', 'Los días dos y tres son más cortos.'] },
  { pic: 'sonido', name: 'Subí el volumen', what: ['Cada momento tiene su música: la persecución, el mapa, tu novia, el cierre del día.', 'Las bandas de la vereda tocan ahí mismo. Acercate y escuchá.', 'El mate, el trapo, el silbato y cada cosa que vendés tienen su sonido.', 'Tus conos, tu parlante, tu parrilla y tu perro también.'] },
  { pic: 'calle', name: 'La calle, más viva', what: ['Gente en serio al volante, en bici y en moto.', 'Cada barrio tiene su escena en la vereda: tango, asado, mozos y fotos de novios.', 'A veces pasa algo raro: una marcha, una mudanza o la copa.', 'Probate la ropa en el celu y guardá tus fotos en el álbum.'] },
  { pic: 'navidad', name: 'Regalo de Navidad', what: ['Jugá el 24 o el 25 de diciembre y te llevás el gorro de Papá Noel.', 'Es gratis y te lo quedás para siempre.', 'Te lo ponés y te lo sacás desde el celu, en Ropa.'] },
  { pic: 'banda', name: 'Tu propia banda', what: ['Contratá gente desde el celu y poné a alguien en cada esquina.', 'Vos elegís cuánto te toca. Si apretás mucho, te traicionan.', 'Otras bandas atacan tus esquinas y el comisario pide plata.', 'Tu gente junta plata aunque cierres el juego. Cada día seguido te guarda más.'] },
  { pic: 'novia', name: 'Yamila te busca', what: ['A veces tu novia aparece y te pide explicaciones.', 'Contestá bien. Sabe cuánto ganaste y qué ropa llevás.', 'Si la calmás, cobrás más. Si la dejás plantada, se acuerda.', 'Las flores ayudan.'] },
  { pic: 'botin', name: 'Lo que había en el auto', what: ['Si no te pagan y rompés el vidrio, elegís qué llevarte.', 'Hay nueve cosas, desde un estéreo hasta una empanada de ayer.', 'Lo robado aparece en el celu. Ofrecelo a otros que manejan.', 'Cuanto más caro el barrio, más te pagan.'] },
  { pic: 'selfie', name: 'Selfies, barrios con vida y una urgencia', what: ['Sacate una selfie con el celu y compartila.', 'Cada barrio tiene sus autos y sus cosas en la vereda.', 'Rayar, romper vidrios y pelear a trapazos se ve mucho mejor.', '¿Te estás meando? Buscá dónde esconderte antes de que sea tarde.'] },
  { pic: 'ayudantes', name: 'Tu primer día y tus ayudantes', what: ['El primer día es más corto y siempre trae una sorpresa.', 'Tu próximo barrio está siempre a la vista, debajo de la plata.', 'Los que manejan se acuerdan de vos, para bien o para mal.', 'Contratá ayudantes en el mapa. Trabajan tus otros barrios.'] },
  { pic: 'celu', name: 'Celu y mapa nuevos', what: ['El celu ahora tiene apps y fotos de todo lo que comprás.', 'El mapa muestra la foto de cada barrio y la ropa que pide.', 'La ciudad se ve mucho mejor desde arriba.', 'Pistas para tu primer auto, aunque saltees el tutorial.'] },
  { pic: 'tutorial', name: 'Aprendé a estacionar', what: ['Un tutorial corto te acompaña en los dos primeros autos.', 'Lo podés repetir desde la pausa.'] },
  { pic: 'monumentos', name: 'Cada barrio, su postal', what: ['Trabajás al lado del lugar famoso de cada barrio.', 'Monumentos hechos de nuevo a partir de fotos reales.', 'Día de partido en el Monumental.'] },
  { pic: 'partido', name: 'Partido en la Bombonera', what: ['Día de partido: más autos, menos lugares y precio de partido.', 'Podés mirar el partido adentro de la cancha.', 'Si no te pagan, elegís qué hacer.', 'Peleas a trapazos con otros trapitos.'] },
  { pic: 'inicio', name: 'Salió Trapitos', what: ['Ocho barrios de Buenos Aires para copar.', 'Ropa para cada barrio y cosas para venderles a los que manejan.', 'Música propia en cada barrio.'] },
]

export const LATEST = UPDATES[0]
export const updatePic = (u: Update): string => PICS[`./updates/${u.pic}.webp`]

export const updateList = (): HTMLElement => h('ul.cambios', {}, ...UPDATES.map((u) => h('li', {},
  h('img', { loading: 'lazy', src: updatePic(u), alt: '', width: 640, height: 300 }),
  h('h3.fina', {}, u.name),
  ...u.what.map((w) => h('p', {}, w)))))

export function showUpdates(sheets: Sheets): void {
  sheets.show({ kind: 'cambios', label: 'Novedades', onEsc: sheets.close }, h('section.hoja', {},
    h('h2.fina', {}, 'Novedades'), updateList(),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: sheets.close }, 'Cerrar'))))
}
