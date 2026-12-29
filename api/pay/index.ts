import { paymentService } from '../_lib/payments.js'
import { answerOrFail, ipOf, readForm, refuse, reply } from '../_lib/request.js'
import { playerOf, sessionEnded } from '../_lib/session.js'

const ROOM = /^[\w-]{0,64}$/
const CARD_TOKEN = /^\w{16,64}$/

export function GET(request: Request): Promise<Response> {
  return answerOrFail('payment not read', async () => {
    const user = await playerOf(request)
    return user ? reply({ ...await paymentService.check(user.id), email: user.email }) : sessionEnded()
  })
}

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const { room, card } = body
  if (room !== null && (typeof room !== 'string' || !ROOM.test(room))) return refuse(400, 'invalid')
  if (card !== undefined && (typeof card !== 'string' || !CARD_TOKEN.test(card))) return refuse(400, 'invalid')
  const back = `${request.headers.get('origin')}/online${room === null ? '' : `?sala=${room}`}`
  return answerOrFail('payment not started', async () => {
    const user = await playerOf(request)
    if (!user) return sessionEnded()
    return reply(card ? await paymentService.payWithCard(user, card, back, ipOf(request)) : await paymentService.start(user.id, back))
  })
}
