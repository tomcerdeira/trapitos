export interface Autor { red: 'instagram' | 'x'; user: string }
export const PERFIL: Record<Autor['red'], { red: string; url: string }> = { instagram: { red: 'Instagram', url: 'https://www.instagram.com/' }, x: { red: 'X', url: 'https://x.com/' } }
const deInstagram = (...users: string[]): readonly Autor[] => users.map((user) => ({ red: 'instagram', user }))
export const AUTORES = {
  kiosco: deInstagram('kev_bentancur', 'alan_flores88', 'jereemias.nahuell', 'gabriel10barbieri', 'altomare.mauro', 'lea.torrez.g', 'fantaguzzi.oficial'),
  fafafa: deInstagram('fenixmultiverse', 'fer.tora23'),
} as const
