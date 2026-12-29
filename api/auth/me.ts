import { answerOrFail, reply } from '../_lib/request.js'
import { endSession, forPlayer, readSession } from '../_lib/session.js'
import { userRepository } from '../_lib/users.js'

export function GET(request: Request): Promise<Response> {
  return answerOrFail('session not read', async () => {
    const session = readSession(request)
    const user = session && await userRepository.findBySession(session)
    return user ? reply({ user: forPlayer(user) }) : endSession({ error: 'session' }, 401)
  })
}
