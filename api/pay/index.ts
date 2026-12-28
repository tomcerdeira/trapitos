import { paymentService } from '../_lib/payments.js'
import { answerOrFail, cleanEmail, readForm, refuse, reply } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'
import { userRepository } from '../_lib/users.js'

const ROOM = /^[\w-]{0,64}$/

export function GET(request: Request): Promise<Response> {
  return answerOrFail('payment not read', async () => {
    const id = sessionUserId(request)
    const user = id && await userRepository.findById(id)
    return user ? reply({ ...await paymentService.check(user.id), email: user.email }) : endSession({ error: 'session' }, 401)
  })
}

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email), { room } = body
  if (!email || (room !== null && (typeof room !== 'string' || !ROOM.test(room)))) return refuse(400, 'invalid')
  const back = `${request.headers.get('origin')}/online${room === null ? '' : `?sala=${room}`}`
  return answerOrFail('payment not started', async () => {
    const id = sessionUserId(request)
    const user = id && await userRepository.findById(id)
    return user ? reply(await paymentService.start(user.id, email, back)) : endSession({ error: 'session' }, 401)
  })
}
