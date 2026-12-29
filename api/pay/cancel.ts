import { paymentService } from '../_lib/payments.js'
import { answerOrFail, readForm, reply } from '../_lib/request.js'
import { endSession, readSession } from '../_lib/session.js'
import { userRepository } from '../_lib/users.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  return answerOrFail('renewal not cancelled', async () => {
    const session = readSession(request)
    const user = session && await userRepository.findBySession(session)
    return user ? reply(await paymentService.stopRenewal(user.id)) : endSession({ error: 'session' }, 401)
  })
}
