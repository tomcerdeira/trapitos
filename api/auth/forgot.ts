import { waitUntil } from '@vercel/functions'
import { accountService } from '../_lib/accounts.js'
import { answerOrFail, cleanEmail, ipOf, readForm, refuse, reply } from '../_lib/request.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email)
  if (!email) return refuse(400, 'invalid')
  return answerOrFail('reset not started', async () => {
    const sendLink = await accountService.startReset(email, `${request.headers.get('origin')}/online`, ipOf(request))
    // After the answer, or the time shows who has an account.
    waitUntil(sendLink().catch((e) => console.error('reset email not sent', e instanceof Error ? e.message : 'unknown error')))
    return reply({ ok: true })
  })
}
