import { accountService } from '../_lib/accounts.js'
import { PASSWORD_MAX, PASSWORD_MIN } from '../_lib/password.js'
import { answerOrFail, ipOf, readForm, refuse } from '../_lib/request.js'
import { startSession } from '../_lib/session.js'

const TOKEN = /^[\w-]{43}$/

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const { token, password } = body
  if (typeof token !== 'string' || !TOKEN.test(token)) return refuse(400, 'link')
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return refuse(400, 'invalid')
  return answerOrFail('password not changed', async () => {
    const user = await accountService.resetPassword(token, password, ipOf(request))
    return user ? startSession(user) : refuse(400, 'link')
  })
}
