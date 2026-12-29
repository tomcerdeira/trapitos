import { createHash } from 'node:crypto'
import { limitRepository } from './limits.js'
import { hashPassword, validatePassword } from './password.js'
import { type User, userRepository } from './users.js'

/** An unknown email must take as long as a wrong password, or the time tells which emails have an account. */
const NOBODY = { password_salt: 'trapitos-dummy-salt', password_hash: `${'A'.repeat(43)}=` }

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

  /** scripts/reset.mjs makes the token and saves the same hash. */
  async resetPassword(token: string, password: string, ip: string): Promise<User | undefined> {
    await this.limits.take({ 'reset-ip': ip })
    const { hash, salt } = await hashPassword(password)
    return this.users.replacePassword(createHash('sha256').update(token).digest('hex'), { password_hash: hash, password_salt: salt })
  }
}

export const accountService = new AccountService()
