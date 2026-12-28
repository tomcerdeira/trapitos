import { refuse, sameOrigin } from '../_lib/request.js'
import { endSession } from '../_lib/session.js'

export function POST(request: Request): Response {
  return sameOrigin(request) ? endSession({ ok: true }) : refuse(403, 'origin')
}
