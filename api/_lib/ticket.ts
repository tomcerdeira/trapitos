import { createHmac, createPrivateKey, sign } from 'node:crypto'
import { packLook, type Persona } from '../../src/persona.js'
import { requireSecret } from './session.js'
import type { User } from './users.js'

const TTL_SECONDS = 120
const PKCS8_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex')

/** The room server has only the public half of this key, in its constants.ts. A new JWT_SECRET needs a new public key there. */
function roomKey() {
  const seed = createHmac('sha256', requireSecret()).update('trapitos room ticket').digest()
  return createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, seed]), format: 'der', type: 'pkcs8' })
}

export function roomTicket({ id, username }: Pick<User, 'id' | 'username'>, look: Persona, xp: number): string {
  const head = Buffer.alloc(8)
  head.writeUInt32LE(Math.floor(Date.now() / 1000) + TTL_SECONDS)
  head.writeUInt32LE(xp, 4)
  const body = Buffer.concat([head, Buffer.from(id.replaceAll('-', ''), 'hex'), Buffer.from([username.length]), Buffer.from(username), packLook(look)])
  return `${body.toString('base64url')}.${sign(null, body, roomKey()).toString('base64url')}`
}
