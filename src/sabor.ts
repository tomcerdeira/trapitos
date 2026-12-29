// No three or DOM.
import type { BarrioId, CarKind, Card } from './rules'
import type { CosaId } from './ventas'

export interface Llamado { who: string; ask: string; bye: string }
export type Escena = 'pintores' | 'murga' | 'empanadas' | 'pena' | 'antiguedades' | 'recorrido' | 'cafe' | 'influencer' | 'autografos' | 'recital' | 'comitiva' | 'regata' | 'brindis' | 'estreno' | 'maraton'
export interface Sorpresa { title: string; sub: string; seconds: number; boost: number; car?: CarKind; scene?: Escena }
interface Sabor {
  llegan: readonly string[]
  gracias: readonly string[]
  quieren: readonly CosaId[]
  sorpresas: readonly Sorpresa[]
  historia: Card
  llamado: Llamado
}

export const SABOR: Record<BarrioId, Sabor> = {
  boca: {
    llegan: ['¿Caminito es para allá o me van a robar?', 'Vengo a la cancha. ¿Hoy hay partido?', 'Pensión, conventillo, museo... ¿acá se puede dejar?', 'Mi abuelo bajó del barco en esta esquina.'],
    gracias: ['Grande, xeneize.', 'Te traigo un choripán a la vuelta.'],
    quieren: ['chupetines', 'vidrios'],
    sorpresas: [
      { title: 'Bajó un crucero', sub: 'Turistas por todos lados: +40%', seconds: 80, boost: 1.4 },
      { title: 'Feria de pintores', sub: 'Compran cuadros y te dejan +35%', seconds: 80, boost: 1.35, scene: 'pintores' },
      { title: 'Pasa la murga', sub: 'Cortaron media calle. Pagan +45%', seconds: 80, boost: 1.45, scene: 'murga' },
    ],
    historia: { title: 'El cuadro del puerto', text: 'Un pintor de Caminito quiere retratarte. Dice que tenés "luz de trapo".', options: [
      { label: 'Posar una hora', roll: (r) => (r() < 0.65 ? { text: 'Lo compró un alemán. El pintor te dio la mitad.', money: 5 } : { text: 'Te pintó con seis dedos.', money: 0 }) },
      { label: 'Venderle un trapo viejo', roll: () => ({ text: 'Lo colgó enmarcado. Arte contemporáneo.', money: 2 }) } ] },
    llamado: { who: 'El Tano de la cantina', ask: 'Pibe, tengo cuarenta rabas en el baúl. Si se enfrían, te enfrío a vos.', bye: 'Llegaron crocantes. Pasá cuando quieras. Bueno, los martes.' },
  },
  mataderos: {
    llegan: ['Traigo dos fardos y una suegra. ¿Dónde lo meto?', 'Vengo a la feria por las empanadas. Las de carne cortada a cuchillo.', 'Este acoplado no dobla, avisado estás.', '¿El caballo paga lugar?'],
    gracias: ['Muchas gracias, paisano.', 'Dios se lo pague, m\'hijo. Y yo también, tome.'],
    quieren: ['cafe', 'chupetines'],
    sorpresas: [
      { title: 'Arrancó la feria', sub: 'Viene un flete cargado y todos pagan +35%', seconds: 85, boost: 1.35, car: 'flete' },
      { title: 'Concurso de empanadas', sub: 'Nadie se va con hambre. Pagan +40%', seconds: 80, boost: 1.4, scene: 'empanadas' },
      { title: 'Peña en la vereda', sub: 'Zapatean hasta los caballos: +45%', seconds: 80, boost: 1.45, scene: 'pena' },
    ],
    historia: { title: 'Carrera de sortija', text: 'Falta un jinete. Te ofrecen un caballo que se llama Tranquilo.', options: [
      { label: 'Montar', roll: (r) => (r() < 0.45 ? { text: 'Embocaste la sortija con el trapo en la mano. Ovación.', money: 8 } : { text: 'No se llamaba así por tranquilo.', money: -3 }) },
      { label: 'Cuidar los caballos', roll: () => ({ text: 'Son más fáciles que los autos. Frenan solos.', money: 3 }) } ] },
    llamado: { who: 'Don Zoilo', ask: 'Mocito, dejé la chata lejos y tengo el asado prendido. Tráigamela al trote.', bye: 'Ha cumplido. Vaya sacando del costillar.' },
  },
  santelmo: {
    llegan: ['Con estos adoquines perdí una tuerca.', 'Traigo un ropero de 1890 en el techo. Con cuidado.', 'Vengo a vender un gramófono. ¿Vos no querés uno?', '¿Este lugar es original de época?'],
    gracias: ['Pieza única, vos.', 'Un caballero, como los de antes.'],
    quieren: ['panuelos', 'cafe'],
    sorpresas: [
      { title: 'Milonga en la plaza', sub: 'Bailan hasta los semáforos: +45%', seconds: 80, boost: 1.45 },
      { title: 'Feria de antigüedades', sub: 'Casi venden tu trapo. Pagan +40%', seconds: 80, boost: 1.4, scene: 'antiguedades' },
      { title: 'Recorrido de fantasmas', sub: 'Salen con miedo y pagan +50%', seconds: 80, boost: 1.5, scene: 'recorrido' },
    ],
    historia: { title: 'El sifón azul', text: 'Una señora vende un sifón "del Virreinato". Tiene código de barras.', options: [
      { label: 'Comprarlo igual', roll: (r) => (r() < 0.5 ? { text: 'Se lo vendiste a un francés por diez veces más.', money: 7 } : { text: 'Era de soda. Y estaba vacío.', money: -2 }) },
      { label: 'Avisarle a todos', roll: () => ({ text: 'La señora te sacó corriendo. Los clientes te dieron propina.', money: 2 }) } ] },
    llamado: { who: 'Rosita, la del tablao', ask: 'Corazón, el bandoneón está en el baúl y la orquesta empieza en diez.', bye: 'Te dedico el próximo tango. El triste no, el otro.' },
  },
  palermo: {
    llegan: ['¿Acá hay cargador para el eléctrico?', 'Tengo reserva para el brunch, es un segundito de dos horas.', 'Vengo a la vete, el perro tiene ansiedad.', '¿Aceptás cripto, transferencia o abrazo?'],
    gracias: ['Sos re buena energía.', 'Te sigo en todas las redes, literal.'],
    quieren: ['cargador', 'gomitas'],
    sorpresas: [
      { title: 'Están filmando una publicidad', sub: 'Cae un deportivo y pagan +50%', seconds: 80, boost: 1.5, car: 'cabrio' },
      { title: 'Abrió otra cafetería', sub: 'Es la sexta de la cuadra. Pagan +45%', seconds: 80, boost: 1.45, scene: 'cafe' },
      { title: 'Llegó una influencer', sub: 'Filma todo, hasta tu trapo: +55%', seconds: 80, boost: 1.55, scene: 'influencer' },
    ],
    historia: { title: 'Trapo de autor', text: 'Un diseñador quiere hacer una colección cápsula con tu trapo.', options: [
      { label: 'Firmar', roll: (r) => (r() < 0.6 ? { text: 'Agotada en una hora. Te mandaron regalías.', money: 8 } : { text: 'Te pagaron en visibilidad.', money: -1 }) },
      { label: 'Pedir efectivo', roll: () => ({ text: 'Puso cara de asco. Y puso los billetes.', money: 4 }) } ] },
    llamado: { who: 'Una emprendedora', ask: 'Holis, tengo cien budines veganos en el auto y la feria ya abrió.', bye: 'Te guardé uno de zanahoria. De nada.' },
  },
  nunez: {
    llegan: ['¡Que ya salen a la cancha! ¿Entra o no entra?', 'Vengo desde Rosario para esto. No me falles.', 'Tengo la entrada en una mano y al pibe en la otra.', '¿Cómo salió la reserva?'],
    gracias: ['Si ganamos, vengo y te abrazo.', '¡Aguante, millo! O el que sea.'],
    quieren: ['chupetines', 'paraguas'],
    sorpresas: [
      { title: 'Abrieron las puertas', sub: 'Todos llegan tarde y pagan +55%', seconds: 75, boost: 1.55 },
      { title: 'Firma de autógrafos', sub: 'Vino el nueve. Pagan +50%', seconds: 80, boost: 1.5, scene: 'autografos' },
      { title: 'Recital en el estadio', sub: 'Toca una banda de los ochenta: +60%', seconds: 75, boost: 1.6, scene: 'recital' },
    ],
    historia: { title: 'Le falta uno', text: 'Un equipo de veteranos juega al lado del estadio. Les falta el arquero.', options: [
      { label: 'Atajar con el trapo', roll: (r) => (r() < 0.55 ? { text: 'Atajaste un penal a trapazos. Es legal, nadie leyó el reglamento.', money: 7 } : { text: 'Te comiste ocho. Uno desde el saque.', money: -2 }) },
      { label: 'Cobrar la entrada', roll: () => ({ text: 'Había doce personas. Once pagaron.', money: 3 }) } ] },
    llamado: { who: 'El Beto, de la peña', ask: '¡Hermano, los bombos están en el auto y la hinchada está muda!', bye: '¡Escuchá eso! ¡Eso lo hiciste vos!' },
  },
  recoleta: {
    llegan: ['Joven, es un clásico de colección. Respire lejos.', 'Vengo al cementerio. De visita, por ahora.', 'Avísele al portero que llegó la doctora.', 'Tengo té con las chicas a las cinco. En punto.'],
    gracias: ['Muy correcto. Me sorprende.', 'Tome, y no se lo gaste en vino.'],
    quieren: ['flores', 'panuelos'],
    sorpresas: [
      { title: 'Casamiento en la basílica', sub: 'Llega una limusina y dejan +50%', seconds: 85, boost: 1.5, car: 'limo' },
      { title: 'Remate de arte', sub: 'Levantan la mano por todo: +45%', seconds: 80, boost: 1.45, scene: 'pintores' },
      { title: 'Vino un embajador', sub: 'Llega en limusina y deja +55%', seconds: 85, boost: 1.55, car: 'limo', scene: 'comitiva' },
    ],
    historia: { title: 'La herencia', text: 'Un abogado busca al heredero de una condesa. Dice que tenés su nariz.', options: [
      { label: 'Decir que sí', roll: (r) => (r() < 0.4 ? { text: 'Te tocó un juego de té. De plata.', money: 9 } : { text: 'Heredaste las expensas.', money: -4 }) },
      { label: 'Cuidarle el auto', roll: () => ({ text: 'Honorarios por honorarios. Pagó bien.', money: 3 }) } ] },
    llamado: { who: 'La viuda del quinto piso', ask: 'Muchacho, mi coche, mi sombrero y mi pastilla están en el mismo lugar. Tráigalos.', bye: 'Le diría su nombre a mis amigas, si se lo hubiera preguntado.' },
  },
  madero: {
    llegan: ['Tengo una call en el piso cuarenta. Ya.', '¿Hay valet o sos vos?', 'Si lo rayás, te compro la cuadra y te echo.', 'Dejalo mirando al río, que le gusta.'],
    gracias: ['Mandame la factura. Ah, cierto.', 'Buen servicio. Te pongo cinco estrellas.'],
    quieren: ['cafe', 'cargador'],
    sorpresas: [
      { title: 'Convención de cripto', sub: 'Hoy se sienten ricos: +60%', seconds: 80, boost: 1.6, car: 'cabrio' },
      { title: 'Regata en los diques', sub: 'Festejan antes de correr: +50%', seconds: 80, boost: 1.5, scene: 'regata' },
      { title: 'Cena de empresarios', sub: 'Paga la empresa: +65%', seconds: 80, boost: 1.65, scene: 'brindis' },
    ],
    historia: { title: 'El yate', text: 'Un señor pregunta si también estacionás barcos.', options: [
      { label: 'Decir que obvio', roll: (r) => (r() < 0.5 ? { text: 'Dale, dale, dale... ¡ahí! Amarrado a diez centímetros.', money: 10 } : { text: 'Los barcos no frenan. Hoy aprendiste eso.', money: -5 }) },
      { label: 'Lavarle la cubierta', roll: () => ({ text: 'Tiene más metros que tu barrio.', money: 4 }) } ] },
    llamado: { who: 'Un CEO', ask: 'Mi asistente está de vacaciones y yo no sé dónde dejé el auto. Resolvelo.', bye: 'Te ofrecería un puesto, pero ganás más que mis gerentes.' },
  },
  obelisco: {
    llegan: ['¡Doce carriles y ningún lugar!', 'Tengo entradas para el teatro. Empieza hace cinco minutos.', 'Vengo por la pizza de parado. Vuelvo enseguida.', '¿Esto es la fila para festejar algo?'],
    gracias: ['Lo tuyo es teatro del bueno.', 'Aplausos, maestro. De pie.'],
    quieren: ['paraguas', 'flores'],
    sorpresas: [
      { title: 'Festejo en el Obelisco', sub: 'Nadie sabe de qué. Pagan +70%', seconds: 80, boost: 1.7 },
      { title: 'Estreno en Corrientes', sub: 'Salen todos juntos y pagan +60%', seconds: 80, boost: 1.6, scene: 'estreno' },
      { title: 'Maratón por la 9 de Julio', sub: 'Llegan cansados y pagan +55%', seconds: 80, boost: 1.55, scene: 'maraton' },
    ],
    historia: { title: 'Estreno en Corrientes', text: 'Se enfermó el protagonista. La obra se llama "El trapito".', options: [
      { label: 'Salir a escena', roll: (r) => (r() < 0.6 ? { text: 'Diez minutos de aplausos. La crítica dijo "auténtico".', money: 10 } : { text: 'Te olvidaste la letra. Era una sola palabra.', money: -3 }) },
      { label: 'Cuidar los autos del elenco', roll: () => ({ text: 'La vedette te firmó el trapo.', money: 4 }) } ] },
    llamado: { who: 'La vedette', ask: 'Mi amor, las plumas quedaron en el auto y salgo a escena en nada.', bye: 'Un beso enorme. Con plumas.' },
  },
}
