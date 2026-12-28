import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const ITERATIONS = 210_000
const KEY_BYTES = 32
const SALT_BYTES = 16
export const PASSWORD_MIN = 8 // same as minlength in online.html
export const PASSWORD_MAX = 200

const derive = (password: string, salt: string): Promise<Buffer> => promisify(pbkdf2)(password, salt, ITERATIONS, KEY_BYTES, 'sha512')

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = randomBytes(SALT_BYTES).toString('base64')
  return { hash: (await derive(password, salt)).toString('base64'), salt }
}

export async function validatePassword(salt: string, password: string, expectedHash: string): Promise<boolean> {
  const derived = await derive(password, salt), expected = Buffer.from(expectedHash, 'base64')
  return expected.length === derived.length && timingSafeEqual(derived, expected)
}
