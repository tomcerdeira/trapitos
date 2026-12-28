import { hashPassword, validatePassword } from './password.js'
import { type User, userRepository } from './users.js'

/** An unknown email must take as long as a wrong password, or the time tells which emails have an account. */
const NOBODY = { password_salt: 'trapitos-dummy-salt', password_hash: `${'A'.repeat(43)}=` }

class AccountService {
  private readonly users = userRepository

  async signUp(email: string, username: string, password: string): Promise<User> {
    const { hash, salt } = await hashPassword(password)
    return this.users.create({ email, username, password_hash: hash, password_salt: salt })
  }

  async logIn(email: string, password: string): Promise<User | null> {
    const user = await this.users.findWithPassword(email)
    const { password_salt, password_hash } = user ?? NOBODY
    const valid = await validatePassword(password_salt, password, password_hash)
    return user && valid ? user : null
  }
}

export const accountService = new AccountService()
