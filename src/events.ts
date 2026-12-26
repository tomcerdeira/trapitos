/** Steps we count, in the order a player reaches them. The server accepts nothing else. */
export const EVENTS = [
  'nuevo', 'celular', 'compu',
  'de-x', 'de-instagram', 'de-tiktok', 'de-facebook', 'de-whatsapp', 'de-telegram', 'de-reddit', 'de-youtube', 'de-google', 'de-reto', 'de-otro', 'de-directo',
  'vuelve', 'juega', 'silba', 'estaciona', 'cobra', 'termina-tutorial', 'salta-tutorial', 'repite-tutorial',
  'dia-2', 'arranca-2', 'mitad-2', 'dia-3', 'dia-7', 'vende', 'ropa', 'desafio', 'rulo', 'contrata', 'gente-4', 'traicion', 'banda', 'caja', 'racha-3', 'recarga',
  'barrio-2', 'barrio-3', 'barrio-4', 'barrio-5', 'barrio-6', 'barrio-7', 'barrio-8',
] as const
export type EventName = (typeof EVENTS)[number]
