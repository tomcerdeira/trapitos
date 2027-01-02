import { accountService } from '../_lib/accounts.js'
import { PASSWORD_MAX } from '../_lib/password.js'
import { answerOrFail, cleanEmail, ipOf, readForm, refuse } from '../_lib/request.js'
import { startSession } from '../_lib/session.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email), { password } = body
  if (!email || typeof password !== 'string' || !password || password.length > PASSWORD_MAX) return refuse(400, 'invalid')
  return answerOrFail('login failed', async () => {
    const user = await accountService.logIn(email, password, ipOf(request))
    return user ? startSession(user, { remember: body.remember === 'on' }) : refuse(401, 'credentials')
  })
}
