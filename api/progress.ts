import { progressRepository, progressService } from './_lib/progress.js'
import { answerOrFail, readForm, refuse, reply } from './_lib/request.js'
import { playerOf, sessionEnded } from './_lib/session.js'

const RESULT_ID = /^[a-f0-9-]{36}$/

export function GET(request: Request): Promise<Response> {
  return answerOrFail('progress not read', async () => {
    const user = await playerOf(request)
    return user ? reply(await progressRepository.find(user.id)) : sessionEnded()
  })
}

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const { result } = body
  if (typeof result !== 'string' || !RESULT_ID.test(result)) return refuse(400, 'invalid')
  return answerOrFail('result not saved', async () => {
    const user = await playerOf(request)
    if (!user) return sessionEnded()
    const progress = await progressService.add(user, result)
    return progress ? reply(progress) : refuse(404, 'result')
  })
}
