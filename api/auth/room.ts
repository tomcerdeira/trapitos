import { readPersona } from '../../src/persona.js'
import { paymentService } from '../_lib/payments.js'
import { answerOrFail, refuse, reply } from '../_lib/request.js'
import { playerOf, sessionEnded } from '../_lib/session.js'
import { roomTicket } from '../_lib/ticket.js'

export function GET(request: Request): Promise<Response> {
  return answerOrFail('ticket not made', async () => {
    const user = await playerOf(request)
    if (!user) return sessionEnded()
    if (!await paymentService.isPaid(user)) return refuse(402, 'unpaid')
    const look = readPersona(user.look)
    return look ? reply({ ticket: roomTicket(user.id, look) }) : refuse(409, 'look')
  })
}
