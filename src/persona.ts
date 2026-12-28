// No three or DOM here: the server also uses this file. Add new options at the end of a list, because accounts keep the position.

export const SKINS = ['#e6c0a4', '#d9aa88', '#c98f68', '#b57f58', '#96643f', '#7a4d31', '#583724', '#3d2619'] as const
export const HAIR_COLORS = ['#17120f', '#3a2418', '#6b4427', '#a8763e', '#c9a469', '#9c3f1c', '#8d8a86', '#e4e0d8'] as const
export const EYE_COLORS = ['#4a2d1b', '#7d5530', '#8a7a3c', '#4f7a4a', '#4c7fa8', '#7f8f9a'] as const
export const HAIRS = ['bald', 'buzz', 'short', 'quiff', 'curly', 'afro', 'long', 'bun', 'mohawk', 'ponytail', 'braids', 'halfbald'] as const
export const BEARDS = ['none', 'stubble', 'moustache', 'goatee', 'full'] as const

export const BODIES = ['man', 'woman'] as const
export const MARKS = ['none', 'freckles', 'mole', 'scar', 'wrinkles'] as const

const CHOICES = { hair: HAIRS.length, hairColor: HAIR_COLORS.length, beard: BEARDS.length, skin: SKINS.length, eyeColor: EYE_COLORS.length, body: BODIES.length, mark: MARKS.length }
export const SLIDERS = ['height', 'weight', 'jaw', 'chin', 'cheeks', 'eyeSize', 'eyeGap', 'eyeTilt', 'brows', 'noseWidth', 'noseLength', 'noseSize', 'mouthWidth', 'lips', 'earSize', 'earAngle', 'muscle'] as const
export const REACH = 50

export type Choice = keyof typeof CHOICES
export type Slider = (typeof SLIDERS)[number]
export type Persona = Record<Choice | Slider, number>

export const isWoman = (p: Pick<Persona, 'body'>): boolean => BODIES[p.body] === 'woman'

const zero = Object.fromEntries(SLIDERS.map((k) => [k, 0])) as Record<Slider, number>
export const START: Persona = { ...zero, hair: 2, hairColor: 0, beard: 3, skin: 3, eyeColor: 0, body: 0, mark: 0 }
/** Accounts from before these options do not have them. */
const ADDED_LATER = { body: 0, mark: 0, muscle: 0 }

const whole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

export function readPersona(value: unknown): Persona | null {
  if (!value || typeof value !== 'object') return null
  const from: Record<string, unknown> = { ...ADDED_LATER, ...value }
  const ok = Object.entries(CHOICES).every(([k, n]) => whole(from[k], 0, n - 1)) && SLIDERS.every((k) => whole(from[k], -REACH, REACH))
  return ok ? Object.fromEntries([...Object.keys(CHOICES), ...SLIDERS].map((k) => [k, from[k]])) as Persona : null
}

const FIELDS = [...Object.keys(CHOICES), ...SLIDERS] as (Choice | Slider)[]
const lowest = (k: Choice | Slider): number => k in CHOICES ? 0 : -REACH

/** One byte for each option. */
export const packLook = (p: Persona): Uint8Array => Uint8Array.from(FIELDS, (k) => p[k] - lowest(k))
export const unpackLook = (bytes: Uint8Array): Persona | null =>
  bytes.length === FIELDS.length ? readPersona(Object.fromEntries(FIELDS.map((k, i) => [k, bytes[i] + lowest(k)]))) : null

const MARK_CHANCE = 0.4
export function randomPersona(): Persona {
  const pick = (n: number): number => Math.floor(Math.random() * n)
  const near = (): number => Math.round((Math.random() + Math.random() - 1) * REACH)
  const look = { ...Object.fromEntries(SLIDERS.map((k) => [k, near()])), ...Object.fromEntries(Object.entries(CHOICES).map(([k, n]) => [k, pick(n)])) } as Persona
  return { ...look, beard: isWoman(look) ? 0 : look.beard, mark: Math.random() < MARK_CHANCE ? look.mark : 0 }
}
