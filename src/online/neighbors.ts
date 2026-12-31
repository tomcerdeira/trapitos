type Topic = 'crash' | 'grab' | 'paseador' | 'marcha' | 'sodero' | 'amague'

const NAMES = ['Doña Rosa', 'El del 3º B', 'Carlitos', 'La de la esquina', 'Don Héctor', 'La Mirta']
const LINES: Record<Topic, readonly string[]> = {
  crash: ['¡Uh, lo hicieron milanesa!', '¡Mirá para los dos lados, nene!', '¡Se la puso toda!', '¡Eso no es la senda peatonal!', '¡Y eso que venía despacio!', '¡Levantate, que no fue nada!', '¡Yo lo vi todo, oficial!', '¡Otra vez! ¡Hacelo otra vez!'],
  grab: ['¡Dense un beso y listo!', '¡Qué lindo abrazo!', '¡Soltalo, que es mi sobrino!'],
  paseador: ['¡El chiquito es el que muerde!', '¡Junten lo que dejan los perros!'],
  marcha: ['¡Otra vez cortaron la calle!', '¡Quiero dormir la siesta!', '¡Yo también quiero semáforo!'],
  sodero: ['¡Dejame dos sifones!', '¡Me mojaste la vereda!'],
  amague: ['¡Corrieron por nada!', '¡Cayeron como chorlitos!'],
}
const CHANCE = 0.6
const REST_MS = 5000

/** What the neighbors shout from the windows. Null when they have nothing to say. */
export function createNeighbors() {
  let spokeAt = -REST_MS
  let last = ''
  return (topic: Topic) => {
    const now = performance.now()
    if (now - spokeAt < REST_MS || Math.random() > CHANCE) return null
    spokeAt = now
    const lines = LINES[topic].filter(line => line !== last)
    last = lines[Math.floor(Math.random() * lines.length)]
    return { name: NAMES[Math.floor(Math.random() * NAMES.length)], line: last }
  }
}
