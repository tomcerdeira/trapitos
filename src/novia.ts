// No three or DOM.
import type { NoviaClip } from './people/bake'
import type { Gesture } from './people/types'
import { type Rng, type Save, plata, shuffled } from './rules'
import { type BotinId, venta } from './ventas'

export type Visita = 'bien' | 'promesa' | 'mal' | 'plantada'

export interface Hechos { save: Save; parked: number; earned: number; partido: boolean }
export interface Respuesta { dice: string; gesto: Gesture; enojo: number; contesta: string; pose: NoviaClip; da?: BotinId }
export interface Pregunta { dice: string; pose: NoviaClip; opciones: Respuesta[] }

export const ENOJO: Record<Visita | 'nueva', number> = { nueva: 0.5, bien: 0.4, promesa: 0.55, mal: 0.6, plantada: 0.7 }
export const SALUDO: Record<Visita | 'nueva', readonly string[]> = {
  nueva: ['¡Por fin te encuentro! Yo soy tu novia, ¿te acordás?', '¡Ah, pero mirá quién está acá! El desaparecido.'],
  bien: ['Hola, amor. No sonrías, que vengo a hablar en serio.', 'La otra vez me ablandaste. Hoy no.'],
  promesa: ['Pasó el domingo. ¿Y la plata que me prometiste?', '"El domingo te la doy." ¿Te suena esa frase?'],
  mal: ['Ya se me pasó. Mentira, no se me pasó nada.', 'Todo el barrio me pregunta por la otra noche.'],
  plantada: ['El otro día me viste y saliste corriendo. ¡Corriendo!', 'Hoy no te me escapás. Me puse las botas de correr.'],
}
export const CALLADO = ['¿Te comieron la lengua los ratones?', 'Contestame cuando te hablo.', 'El que calla otorga, ¿sabías?'] as const
export const CALLADO_ENOJO = 0.2

const r = (dice: string, gesto: Gesture, enojo: number, contesta: string, pose: NoviaClip): Respuesta => ({ dice, gesto, enojo, contesta, pose })
const ELEGANTE = ['camisa', 'saco', 'luces']

const donde = ({ parked }: Hechos): Pregunta[] => [
  {
    dice: '¿Dónde estabas? Te llamé siete veces.', pose: 'jarra', opciones: [
      parked ? r('Acá, laburando', 'charla', -0.15, 'Bueno, eso se nota. Tenés olor a caño de escape.', 'brazos') : r('Acá, laburando', 'charla', 0.2, '¿Laburando? ¡No estacionaste ni un auto!', 'cielo'),
      r('Se me murió el celu', 'hombros', 0.1, '¿Se murió? Me clavaste el visto hace diez minutos.', 'senala'),
      r('En lo de mi vieja', 'inocente', 0.25, 'Vengo de lo de tu vieja. Ella también te está buscando.', 'reclama'),
    ],
  },
  {
    dice: '¿Sabés qué hora es? La comida ya está fría.', pose: 'reclama', opciones: [
      r('Me gusta fría', 'inocente', -0.1, 'Era sopa.', 'brazos'),
      r('Se me pasó la hora', 'hombros', 0.05, 'Se te pasa la hora, mi cumpleaños y el aniversario.', 'senala'),
      r('Ya comí un chori', 'charla', 0.2, '¿Un chori? ¡Estuve dos horas cocinando!', 'cielo'),
    ],
  },
  {
    dice: 'Tu celu dice "en línea". ¿En línea con quién?', pose: 'senala', opciones: [
      r('Te estaba por escribir', 'perdon', -0.15, 'Qué casualidad. Siempre estás por escribirme.', 'jarra'),
      r('Miraba el pronóstico', 'inocente', 0.05, '¿Y? ¿Anuncian tormenta? Porque yo la veo venir.', 'brazos'),
      r('Con el mecánico', 'charla', 0.2, '¿Qué mecánico? ¡Si vos no tenés auto!', 'reclama'),
    ],
  },
  {
    dice: 'Quedamos a las cuatro. ¿Te acordás de mí?', pose: 'dolida', opciones: [
      r('Perdón. Hoy te lo compenso', 'perdon', -0.15, 'Lo quiero por escrito. Y firmado.', 'senala'),
      r('Se me complicó con un auto', 'hombros', 0.1, 'Yo también soy complicada y a mí no me atendés.', 'jarra'),
      r('¿No era mañana?', 'inocente', 0.2, 'Mañana también me vas a dejar esperando, parece.', 'cielo'),
    ],
  },
]

const PARTIDO: Pregunta = {
    dice: '¿Estás laburando o estás mirando el partido?', pose: 'senala', opciones: [
      r('Las dos cosas', 'hombros', -0.1, 'Por lo menos sos sincero.', 'brazos'),
      r('¿Qué partido?', 'inocente', 0.3, '¡Se escucha la cancha desde mi casa!', 'cielo'),
      r('Escuché el gol, nada más', 'charla', -0.05, '¿Y quién lo hizo? No, no me cuentes.', 'jarra'),
    ],
}
const SIN_PLATA: readonly Pregunta[] = [
  {
    dice: '¿Todo el día en la calle y no hiciste un peso?', pose: 'reclama', opciones: [
      r('Hoy la calle está dura', 'hombros', -0.15, 'Eso te lo creo. Está dura para todos.', 'brazos'),
      r('Vine a tomar aire', 'charla', 0.2, '¿Aire? ¡Si acá pasa el 60 cada cinco minutos!', 'cielo'),
      r('Estoy invirtiendo en mi futuro', 'inocente', 0.1, 'Tu futuro me debe tres meses de luz.', 'pide'),
    ],
  },
  {
    dice: '¿No trajiste nada? ¿Ni una moneda?', pose: 'pide', opciones: [
      r('Recién arranco', 'charla', -0.1, 'Recién arrancás desde que te conozco.', 'brazos'),
      r('Hoy pagan con abrazos', 'inocente', 0.1, 'Llevale un abrazo al del alquiler.', 'senala'),
      r('Me robaron', 'hombros', 0.2, '¿Quién te va a robar? ¿Otro trapito?', 'cielo'),
    ],
  },
]
const conPlata = (earned: number): Pregunta[] => [
  {
    dice: '¿Y la plata de hoy? ¿Cuánto hiciste?', pose: 'pide', opciones: [
      r(`${plata(earned)}, contados`, 'charla', -0.15, 'Mirá vos. Dijo la verdad y no se murió.', 'jarra'),
      r('Nada, un día flojo', 'hombros', 0.25, 'Te vi cobrar recién. Desde la esquina.', 'senala'),
      r('No llevo la cuenta', 'inocente', 0.1, 'Quedate tranquilo. La cuenta la llevo yo.', 'brazos'),
    ],
  },
  {
    dice: '¿Ese bulto en el bolsillo es plata?', pose: 'senala', opciones: [
      r('Es plata, sí', 'charla', -0.15, '¿Viste? Con la verdad no te muerdo.', 'jarra'),
      r('Son monedas', 'hombros', 0.1, 'Las monedas hacen ruido. Eso hace silencio.', 'brazos'),
      r('Es el trapo', 'inocente', 0.2, 'El trapo lo tenés en la mano.', 'reclama'),
    ],
  },
]
const haciendo = ({ earned, partido }: Hechos): Pregunta[] => [...(partido ? [PARTIDO] : []), ...(earned > 0 ? conPlata(earned) : SIN_PLATA)]

function robada(id: BotinId): Pregunta {
  const what = venta(id).name
  const [dice, pose] = ({
    campera: ['¿Por qué esa campera huele a perfume de mujer?', 'senala'],
    celu: ['¿De quién es ese celu? Dice "Mamá". Tu mamá no usa celu.', 'senala'],
  } as Partial<Record<BotinId, [string, NoviaClip]>>)[id] ?? [`¿${what}? ¿Desde cuándo tenés eso?`, 'reclama' as const]
  return {
    dice, pose, opciones: [
      { ...r('Es un regalo para vos', 'botin', -0.35, '¿Para mí? Ay, gordo. No sé si creerte, pero me lo llevo.', 'dolida'), da: id },
      r('Me lo dio un cliente', 'charla', 0.1, 'Qué generosa que está la gente.', 'brazos'),
      r('Lo encontré tirado', 'hombros', 0.2, '¿Tirado adentro de un auto?', 'cielo'),
    ],
  }
}

function quien({ save }: Hechos, enojo: number): Pregunta[] {
  if (save.botin.length) return [...new Set(save.botin)].map(robada)
  const elegante = ELEGANTE.includes(save.puesta.torso ?? '')
  const list: Pregunta[] = [
    {
      dice: '¿Quién es la rubia que te tiró un beso desde el auto?', pose: 'senala', opciones: [
        r('Una clienta', 'charla', -0.1, 'Clienta. Mirá que yo anoto las patentes.', 'jarra'),
        r('¿Qué rubia?', 'inocente', 0.25, '¡La que saludaste con las dos manos!', 'reclama'),
        r('Mi prima', 'hombros', 0.15, 'Vos no tenés primas. Ya le pregunté a tu tía.', 'brazos'),
      ],
    },
    {
      dice: '¿Quién es Marce? Te mandó un corazón.', pose: 'jarra', opciones: [
        r('Marcelo, el de la grúa', 'charla', -0.1, '¿Y Marcelo te dice "gordo"?', 'brazos'),
        r('Número equivocado', 'hombros', 0.2, 'Te escribe todos los días, el equivocado.', 'senala'),
        r('Una promo del súper', 'inocente', 0.1, 'Ah. ¿Y el súper te extraña?', 'cielo'),
      ],
    },
    {
      dice: '¿Por qué tenés olor a perfume?', pose: 'dolida', opciones: [
        r('Es el pinito de un auto', 'charla', -0.15, 'Puede ser. Es bastante feo.', 'brazos'),
        r('Es mío', 'inocente', 0.2, '¿Tuyo? Si vos te bañás con detergente.', 'reclama'),
        r('Será el tuyo', 'hombros', 0.1, 'Yo hoy no me puse perfume. Te hundís solo.', 'senala'),
      ],
    },
    {
      dice: '¿Y este papelito que tenías en el bolsillo?', pose: 'senala', opciones: [
        r('Es la patente de un cliente', 'charla', -0.1, 'Una patente con un corazoncito arriba.', 'jarra'),
        r('La lista del súper', 'inocente', 0.15, '"Te extraño" no se vende en el súper.', 'cielo'),
        r('Me lo dio tu vieja', 'hombros', 0.2, 'Mi vieja a vos no te da ni la hora.', 'reclama'),
      ],
    },
    {
      dice: '¿Por qué se rió el del kiosco cuando me vio?', pose: 'brazos', opciones: [
        r('Le dije que sos hermosa', 'perdon', -0.15, 'Mentiroso. Pero seguí.', 'jarra'),
        r('Le debo plata', 'hombros', -0.05, 'Que haga la cola. Primero estoy yo.', 'pide'),
        r('Se ríe de todo', 'inocente', 0.15, 'De mí no se ríe nadie. ¿Qué le contaste?', 'reclama'),
      ],
    },
  ]
  if (elegante) list.push({
    dice: '¿Para quién te empilchaste así?', pose: 'dolida', opciones: [
      enojo < 0.55 ? r('Para vos, mi amor', 'perdon', -0.2, 'Qué zalamero. Bueno, seguí.', 'brazos') : r('Para vos, mi amor', 'perdon', 0.15, '¿Para mí? ¡Si no sabías que venía!', 'reclama'),
      r('Lo pide el barrio', 'charla', -0.1, 'El barrio. A mí para salir me ponés las ojotas.', 'jarra'),
      r('Era lo único limpio', 'hombros', 0.1, 'Claro. Porque lo lavé yo.', 'cielo'),
    ],
  })
  return list
}

export const preguntas = [donde, haciendo, quien] as const
export const mezcladas = (rng: Rng, p: Pregunta): Pregunta => ({ ...p, opciones: shuffled(rng, p.opciones) })

export const RECLAMOS = ['Mañana vence el alquiler y no pusiste un peso.', 'Cortaron la luz. Cené con la linterna del celu.', 'El sábado cumple mi vieja. El regalo lo ponés vos.', 'La heladera hace eco. Hay un limón y una duda.', 'Me debés las zapatillas que te compré. Con interés.', 'Se rompió el calefón. Me bañé con agua de la pava.', 'El gato come mejor que yo. Y al gato lo mantengo yo.', 'La vecina cambió la tele. Nosotros seguimos con la de tubo.'] as const
export const SIN_UN_PESO = 2000
export const reclamo = (money: number, mult: number, enojo: number): number => Math.round(Math.min(money * 0.25, 7000 * mult * (0.6 + enojo)) / 100) * 100
