import { readPersona } from '../../src/persona.js'
import { paymentService } from '../_lib/payments.js'
import { answerOrFail, refuse, reply } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'
import { roomTicket } from '../_lib/ticket.js'
import { userRepository } from '../_lib/users.js'

export function GET(request: Request): Promise<Response> {
  return answerOrFail('ticket not made', async () => {
    const id = sessionUserId(request)
    const user = id && await userRepository.findById(id)
    if (!user) return endSession({ error: 'session' }, 401)
    if (!await paymentService.isPaid(user)) return refuse(402, 'unpaid')
    const look = readPersona(user.look)
    return look ? reply({ ticket: roomTicket(look) }) : refuse(409, 'look')
  })
}
