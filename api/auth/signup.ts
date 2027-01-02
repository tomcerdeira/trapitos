import { accountService } from '../_lib/accounts.js'
import { PASSWORD_MAX, PASSWORD_MIN } from '../_lib/password.js'
import { answerOrFail, cleanEmail, ipOf, readForm, refuse } from '../_lib/request.js'
import { requireSecret, startSession } from '../_lib/session.js'

/** Same rule as the pattern in online.html. */
const USERNAME = /^[A-Za-z0-9_.]{3,16}$/

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email), { password } = body
  const username = typeof body.username === 'string' ? body.username.trim() : ''
  if (!email || !USERNAME.test(username) || typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return refuse(400, 'invalid')
  return answerOrFail('account not created', async () => {
    requireSecret() // or the account is made and the player still gets an error
    return startSession(await accountService.signUp(email, username, password, ipOf(request)), { status: 201 })
  })
}
