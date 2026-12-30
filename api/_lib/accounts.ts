import { createHash, randomBytes } from 'node:crypto'
import { limitRepository } from './limits.js'
import { hashPassword, validatePassword } from './password.js'
import { resend } from './resend.js'
import { type User, userRepository } from './users.js'

/** An unknown email must take as long as a wrong password, or the time shows who has an account. */
const NOBODY = { password_salt: 'trapitos-dummy-salt', password_hash: `${'A'.repeat(43)}=` }

/** Same hash as scripts/reset.mjs. */
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')

class AccountService {
  private readonly users = userRepository
  private readonly limits = limitRepository

  async signUp(email: string, username: string, password: string, ip: string): Promise<User> {
    await this.limits.take({ 'signup-ip': ip })
    const { hash, salt } = await hashPassword(password)
    return this.users.create({ email, username, password_hash: hash, password_salt: salt })
  }

  async logIn(email: string, password: string, ip: string): Promise<User | null> {
    const tries = { 'login-pair': `${email} ${ip}`, 'login-ip': ip, 'login-email': email }
    await this.limits.take(tries)
    const user = await this.users.findWithPassword(email)
    const { password_salt, password_hash } = user ?? NOBODY
    const valid = await validatePassword(password_salt, password, password_hash)
    if (!user || !valid) return null
    await this.limits.giveBack(tries)
    return user
  }

  async startReset(email: string, page: string, ip: string): Promise<() => Promise<void>> {
    await this.limits.take({ 'forgot-ip': ip, 'forgot-email': email })
    const token = randomBytes(32).toString('base64url')
    const username = await this.users.saveReset(email, hashToken(token))
    return async () => { if (username) await resend.sendReset(email, username, `${page}#reset=${token}`) }
  }

  async resetPassword(token: string, password: string, ip: string): Promise<User | undefined> {
    await this.limits.take({ 'reset-ip': ip })
    const { hash, salt } = await hashPassword(password)
    return this.users.replacePassword(hashToken(token), { password_hash: hash, password_salt: salt })
  }
}

export const accountService = new AccountService()
