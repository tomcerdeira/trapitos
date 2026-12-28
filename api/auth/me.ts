import { answerOrFail, reply } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'
import { userRepository } from '../_lib/users.js'

export function GET(request: Request): Promise<Response> {
  return answerOrFail('session not read', async () => {
    const id = sessionUserId(request)
    const user = id && await userRepository.findById(id)
    return user ? reply({ user }) : endSession({ error: 'session' }, 401)
  })
}
