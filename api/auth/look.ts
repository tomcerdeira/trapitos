import { readPersona } from '../../src/persona.js'
import { answerOrFail, readForm, refuse, reply } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'
import { userRepository } from '../_lib/users.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const look = readPersona(body.look)
  if (!look) return refuse(400, 'invalid')
  return answerOrFail('look not saved', async () => {
    const id = sessionUserId(request)
    const saved = id && await userRepository.saveLook(id, look)
    return saved ? reply({ look }) : endSession({ error: 'session' }, 401)
  })
}
