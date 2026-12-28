import { paymentService } from '../_lib/payments.js'
import { answerOrFail, readForm, reply } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  return answerOrFail('renewal not cancelled', async () => {
    const id = sessionUserId(request)
    return id ? reply(await paymentService.stopRenewal(id)) : endSession({ error: 'session' }, 401)
  })
}
