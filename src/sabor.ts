// How people talk and what happens in each barrio. No three or DOM.
import type { BarrioId, CarKind, Card } from './rules'
import type { CosaId } from './ventas'

export interface Llamado { who: string; ask: string; bye: string }
export interface Sorpresa { title: string; sub: string; seconds: number; boost: number; car?: CarKind }
export interface Sabor {
  /** What drivers say on arrival, besides their own lines. */
  llegan: readonly string[]
  gracias: readonly string[]
  /** People who pass by and say something: who and what. */
  vereda: readonly (readonly [string, string])[]
  /** What sells the most here. */
  quieren: readonly CosaId[]
  sorpresa: Sorpresa
  historia: Card
  llamado: Llamado
}

export const SABOR: Record<BarrioId, Sabor> = {
  boca: {
    llegan: ['¿Caminito es para allá o me van a robar?', 'Vengo a la cancha. ¿Hoy hay partido?', 'Pensión, conventillo, museo... ¿acá se puede dejar?', 'Mi abuelo bajó del barco en esta esquina.'],
    gracias: ['Grande, xeneize.', 'Te traigo un choripán a la vuelta.'],
    vereda: [['Un bailarín de tango', '¡Foto con la bailarina, míster! ¡Barato!'], ['Una vecina del conventillo', 'Pibe, abrigate, que con esa remera te vas a enfermar.'], ['Un hincha', 'La hinchada entra a las cinco. Vos hacé lugar.'], ['Un pescador', 'Hoy el Riachuelo casi no tiene olor. Casi.']],
    quieren: ['chupetines', 'vidrios'],
    sorpresa: { title: 'Bajó un crucero', sub: 'Turistas por todos lados: +40%', seconds: 80, boost: 1.4 },
    historia: { title: 'El cuadro del puerto', text: 'Un pintor de Caminito quiere retratarte. Dice que tenés "luz de trapo".', options: [
      { label: 'Posar una hora', roll: (r) => (r() < 0.65 ? { text: 'Lo compró un alemán. El pintor te dio la mitad.', money: 5 } : { text: 'Te pintó con seis dedos.', money: 0 }) },
      { label: 'Venderle un trapo viejo', roll: () => ({ text: 'Lo colgó enmarcado. Arte contemporáneo.', money: 2 }) } ] },
    llamado: { who: 'El Tano de la cantina', ask: 'Pibe, tengo cuarenta rabas en el baúl. Si se enfrían, te enfrío a vos.', bye: 'Llegaron crocantes. Pasá cuando quieras. Bueno, los martes.' },
  },
  mataderos: {
    llegan: ['Traigo dos fardos y una suegra. ¿Dónde lo meto?', 'Vengo a la feria por las empanadas. Las de carne cortada a cuchillo.', 'Este acoplado no dobla, avisado estás.', '¿El caballo paga lugar?'],
    gracias: ['Muchas gracias, paisano.', 'Dios se lo pague, m\'hijo. Y yo también, tome.'],
    vereda: [['Un gaucho', 'A la sortija le erré, pero a la empanada no.'], ['Una señora con mate', '¿Un amargo, m\'hijo? Está recién cebado.'], ['Un payador', 'Aquí me pongo a cantar... si alguien me cuida la bici.'], ['Un tropero', '¡Correte, que atrás viene el tordillo!']],
    quieren: ['cafe', 'chupetines'],
    sorpresa: { title: 'Arrancó la feria', sub: 'Viene un flete cargado y todos pagan +35%', seconds: 85, boost: 1.35, car: 'flete' },
    historia: { title: 'Carrera de sortija', text: 'Falta un jinete. Te ofrecen un caballo que se llama Tranquilo.', options: [
      { label: 'Montar', roll: (r) => (r() < 0.45 ? { text: 'Embocaste la sortija con el trapo en la mano. Ovación.', money: 8 } : { text: 'No se llamaba así por tranquilo.', money: -3 }) },
      { label: 'Cuidar los caballos', roll: () => ({ text: 'Son más fáciles que los autos. Frenan solos.', money: 3 }) } ] },
    llamado: { who: 'Don Zoilo', ask: 'Mocito, dejé la chata lejos y tengo el asado prendido. Tráigamela al trote.', bye: 'Ha cumplido. Vaya sacando del costillar.' },
  },
  santelmo: {
    llegan: ['Con estos adoquines perdí una tuerca.', 'Traigo un ropero de 1890 en el techo. Con cuidado.', 'Vengo a vender un gramófono. ¿Vos no querés uno?', '¿Este lugar es original de época?'],
    gracias: ['Pieza única, vos.', 'Un caballero, como los de antes.'],
    vereda: [['Un anticuario', 'Ese trapo tuyo tiene valor histórico. Te doy cien pesos.'], ['Una milonguera', 'Marcás mejor los autos que mi marido el tango.'], ['Una nena en un banco', 'Paren el mundo, que me quiero estacionar.'], ['Un bandoneonista', 'Una moneda y te toco la que llora.']],
    quieren: ['panuelos', 'cafe'],
    sorpresa: { title: 'Milonga en la plaza', sub: 'Bailan hasta los semáforos: +45%', seconds: 80, boost: 1.45 },
    historia: { title: 'El sifón azul', text: 'Una señora vende un sifón "del Virreinato". Tiene código de barras.', options: [
      { label: 'Comprarlo igual', roll: (r) => (r() < 0.5 ? { text: 'Se lo vendiste a un francés por diez veces más.', money: 7 } : { text: 'Era de soda. Y estaba vacío.', money: -2 }) },
      { label: 'Avisarle a todos', roll: () => ({ text: 'La señora te sacó corriendo. Los clientes te dieron propina.', money: 2 }) } ] },
    llamado: { who: 'Rosita, la del tablao', ask: 'Corazón, el bandoneón está en el baúl y la orquesta empieza en diez.', bye: 'Te dedico el próximo tango. El triste no, el otro.' },
  },
  palermo: {
    llegan: ['¿Acá hay cargador para el eléctrico?', 'Tengo reserva para el brunch, es un segundito de dos horas.', 'Vengo a la vete, el perro tiene ansiedad.', '¿Aceptás cripto, transferencia o abrazo?'],
    gracias: ['Sos re buena energía.', 'Te sigo en todas las redes, literal.'],
    vereda: [['Un barista', 'Hoy tengo un filtrado con notas de trapo húmedo.'], ['Un paseador', '¡Cuidado, van catorce perros y uno solo me hace caso!'], ['Una coach', 'No estacionás autos: acompañás procesos.'], ['Un runner', '¡No me frenes, que pierdo la racha!']],
    quieren: ['cargador', 'gomitas'],
    sorpresa: { title: 'Están filmando una publicidad', sub: 'Cae un deportivo y pagan +50%', seconds: 80, boost: 1.5, car: 'cabrio' },
    historia: { title: 'Trapo de autor', text: 'Un diseñador quiere hacer una colección cápsula con tu trapo.', options: [
      { label: 'Firmar', roll: (r) => (r() < 0.6 ? { text: 'Agotada en una hora. Te mandaron regalías.', money: 8 } : { text: 'Te pagaron en visibilidad.', money: -1 }) },
      { label: 'Pedir efectivo', roll: () => ({ text: 'Puso cara de asco. Y puso los billetes.', money: 4 }) } ] },
    llamado: { who: 'Una emprendedora', ask: 'Holis, tengo cien budines veganos en el auto y la feria ya abrió.', bye: 'Te guardé uno de zanahoria. De nada.' },
  },
  nunez: {
    llegan: ['¡Que ya salen a la cancha! ¿Entra o no entra?', 'Vengo desde Rosario para esto. No me falles.', 'Tengo la entrada en una mano y al pibe en la otra.', '¿Cómo salió la reserva?'],
    gracias: ['Si ganamos, vengo y te abrazo.', '¡Aguante, millo! O el que sea.'],
    vereda: [['Un vendedor de gorros', '¡Gorro, bandera y vincha! ¡Llevá la bandera!'], ['Un pibe con bombo', '¡Bum, bum, bum! ¿Viste? Ya estamos adentro.'], ['Un revendedor', 'Tengo platea, popular y silla de tu casa.'], ['Una abuela con camiseta', 'Yo no me siento hasta que hagan dos.']],
    quieren: ['chupetines', 'paraguas'],
    sorpresa: { title: 'Abrieron las puertas', sub: 'Todos llegan tarde y pagan +55%', seconds: 75, boost: 1.55 },
    historia: { title: 'Le falta uno', text: 'Un equipo de veteranos juega al lado del estadio. Les falta el arquero.', options: [
      { label: 'Atajar con el trapo', roll: (r) => (r() < 0.55 ? { text: 'Atajaste un penal a trapazos. Es legal, nadie leyó el reglamento.', money: 7 } : { text: 'Te comiste ocho. Uno desde el saque.', money: -2 }) },
      { label: 'Cobrar la entrada', roll: () => ({ text: 'Había doce personas. Once pagaron.', money: 3 }) } ] },
    llamado: { who: 'El Beto, de la peña', ask: '¡Hermano, los bombos están en el auto y la hinchada está muda!', bye: '¡Escuchá eso! ¡Eso lo hiciste vos!' },
  },
  recoleta: {
    llegan: ['Joven, es un clásico de colección. Respire lejos.', 'Vengo al cementerio. De visita, por ahora.', 'Avísele al portero que llegó la doctora.', 'Tengo té con las chicas a las cinco. En punto.'],
    gracias: ['Muy correcto. Me sorprende.', 'Tome, y no se lo gaste en vino.'],
    vereda: [['Un portero', 'Los del tercero se quejan del silbido. Los del quinto piden que silbes más fuerte.'], ['Una señora con caniche', 'Napoleón no saluda. Es de buena familia.'], ['Un paseante', 'En esta cuadra hay más mármol que en Italia.'], ['Un embajador', '¿Usted tiene inmunidad diplomática? Qué lástima.']],
    quieren: ['flores', 'panuelos'],
    sorpresa: { title: 'Casamiento en la basílica', sub: 'Llega una limusina y dejan +50%', seconds: 85, boost: 1.5, car: 'limo' },
    historia: { title: 'La herencia', text: 'Un abogado busca al heredero de una condesa. Dice que tenés su nariz.', options: [
      { label: 'Decir que sí', roll: (r) => (r() < 0.4 ? { text: 'Te tocó un juego de té. De plata.', money: 9 } : { text: 'Heredaste las expensas.', money: -4 }) },
      { label: 'Cuidarle el auto', roll: () => ({ text: 'Honorarios por honorarios. Pagó bien.', money: 3 }) } ] },
    llamado: { who: 'La viuda del quinto piso', ask: 'Muchacho, mi coche, mi sombrero y mi pastilla están en el mismo lugar. Tráigalos.', bye: 'Le diría su nombre a mis amigas, si se lo hubiera preguntado.' },
  },
  madero: {
    llegan: ['Tengo una call en el piso cuarenta. Ya.', '¿Hay valet o sos vos?', 'Si lo rayás, te compro la cuadra y te echo.', 'Dejalo mirando al río, que le gusta.'],
    gracias: ['Mandame la factura. Ah, cierto.', 'Buen servicio. Te pongo cinco estrellas.'],
    vereda: [['Un banquero', 'Compré dólares, vendí dólares, almorcé dólares.'], ['Una remera', 'Desde el dique se ve quién estaciona mal. Te anotamos.'], ['Un guardia', 'Acá el que no tiene tarjeta, tiene trapo.'], ['Un turista perdido', '¿Este es el Puente de la Mujer? ¿Y la mujer?']],
    quieren: ['cafe', 'cargador'],
    sorpresa: { title: 'Convención de cripto', sub: 'Hoy se sienten ricos: +60%', seconds: 80, boost: 1.6, car: 'cabrio' },
    historia: { title: 'El yate', text: 'Un señor pregunta si también estacionás barcos.', options: [
      { label: 'Decir que obvio', roll: (r) => (r() < 0.5 ? { text: 'Dale, dale, dale... ¡ahí! Amarrado a diez centímetros.', money: 10 } : { text: 'Los barcos no frenan. Hoy aprendiste eso.', money: -5 }) },
      { label: 'Lavarle la cubierta', roll: () => ({ text: 'Tiene más metros que tu barrio.', money: 4 }) } ] },
    llamado: { who: 'Un CEO', ask: 'Mi asistente está de vacaciones y yo no sé dónde dejé el auto. Resolvelo.', bye: 'Te ofrecería un puesto, pero ganás más que mis gerentes.' },
  },
  obelisco: {
    llegan: ['¡Doce carriles y ningún lugar!', 'Tengo entradas para el teatro. Empieza hace cinco minutos.', 'Vengo por la pizza de parado. Vuelvo enseguida.', '¿Esto es la fila para festejar algo?'],
    gracias: ['Lo tuyo es teatro del bueno.', 'Aplausos, maestro. De pie.'],
    vereda: [['Un arbolito', 'Cambio, cambio, cambio... ¿cambiás trapo?'], ['Un pizzero', '¡Sale una de muzza con fainá para el trapito!'], ['Un actor', 'Hoy función a las nueve. Si no viene nadie, a las diez.'], ['Un manifestante', 'Cortamos un ratito, eh. Un ratito.']],
    quieren: ['paraguas', 'flores'],
    sorpresa: { title: 'Festejo en el Obelisco', sub: 'Nadie sabe de qué. Pagan +70%', seconds: 80, boost: 1.7 },
    historia: { title: 'Estreno en Corrientes', text: 'Se enfermó el protagonista. La obra se llama "El trapito".', options: [
      { label: 'Salir a escena', roll: (r) => (r() < 0.6 ? { text: 'Diez minutos de aplausos. La crítica dijo "auténtico".', money: 10 } : { text: 'Te olvidaste la letra. Era una sola palabra.', money: -3 }) },
      { label: 'Cuidar los autos del elenco', roll: () => ({ text: 'La vedette te firmó el trapo.', money: 4 }) } ] },
    llamado: { who: 'La vedette', ask: 'Mi amor, las plumas quedaron en el auto y salgo a escena en nada.', bye: 'Un beso enorme. Con plumas.' },
  },
}
