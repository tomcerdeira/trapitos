import { answerOrFail, reply } from '../_lib/request.js'
import { forPlayer, playerOf, sessionEnded } from '../_lib/session.js'

export function GET(request: Request): Promise<Response> {
  return answerOrFail('session not read', async () => {
    const user = await playerOf(request)
    return user ? reply({ user: forPlayer(user) }) : sessionEnded()
  })
}
