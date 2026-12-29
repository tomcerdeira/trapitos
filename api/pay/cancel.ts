import { paymentService } from '../_lib/payments.js'
import { answerOrFail, readForm, reply } from '../_lib/request.js'
import { playerOf, sessionEnded } from '../_lib/session.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  return answerOrFail('renewal not cancelled', async () => {
    const user = await playerOf(request)
    return user ? reply(await paymentService.stopRenewal(user.id)) : sessionEnded()
  })
}
