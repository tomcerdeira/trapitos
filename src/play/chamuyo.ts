import { type Rng, pick, shuffled } from '../rules'
import type { World } from './world'

export const CHAMUYO_CHANCE = 0.65
const SECONDS = 5
const SECONDS_PER_LEVEL = 0.8
const ALL_OPTIONS_UNTIL = 3

interface Pero { says: string; good: string; bad: readonly [string, string] }
const PEROS: readonly Pero[] = [
  { says: '¿Todo eso por dejar el auto?', good: 'Por dejarlo no. Por encontrarlo.', bad: ['Sí.', 'Más el IVA.'] },
  { says: 'En la otra cuadra es más barato.', good: 'Allá cuidan de lejos. Yo duermo acá.', bad: ['Y bueno, andá.', '¿Qué otra cuadra?'] },
  { says: 'No tengo efectivo.', good: 'Tengo alias, jefe: trapito.mate.gol', bad: ['Dejame el reloj.', 'Entonces no pagues.'] },
  { says: 'Son cinco minutos, nada más.', good: 'En cinco minutos la grúa se lleva tres.', bad: ['Todos dicen lo mismo.', 'Te cronometro.'] },
  { says: '¡La calle es de todos!', good: 'Por eso la cuidamos entre todos.', bad: ['Esta no. Tiene mi nombre.', 'Callate y pagá.'] },
  { says: '¿Y qué hacés vos por esa plata?', good: 'Miro su auto como si fuera mío.', bad: ['Muevo el trapo.', 'La verdad, poco.'] },
  { says: 'Me parece un robo.', good: 'Robo es lo que pasa cuando no estoy.', bad: ['Gracias.', 'Todavía no viste nada.'] },
  { says: 'El mes pasado era la mitad.', good: 'El mes pasado el chori también, maestro.', bad: ['El mes pasado te mentí.', 'No me acuerdo.'] },
]

export async function chamuyar(w: World, rng: Rng, who: string, valid: () => boolean): Promise<boolean> {
  const { labia } = w.save.self
  const { says, good, bad } = pick(rng, PEROS)
  const answers = shuffled(rng, [good, ...bad.slice(0, labia > ALL_OPTIONS_UNTIL ? 1 : 2)])
  const seconds = SECONDS + labia * SECONDS_PER_LEVEL
  w.hud.say(who, says, seconds, 'ya')
  const i = await w.hud.offer({ title: '¿Qué le decís?', options: answers.map((name) => ({ name })), seconds, valid })
  return i !== null && answers[i] === good
}
