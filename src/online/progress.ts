/** The sum of all the matches of an account, in all the mini games. */
export interface Progress { xp: number; matches: number; wins: number; streak: number }

const TRIES = 4
const AGAIN_MS = 1500

export async function askProgress(): Promise<Progress> {
  const answer = await fetch('/api/progress')
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  return await answer.json() as Progress
}

/** The room server keeps a result for ten minutes, and the site counts it one time. So it is safe to ask again. */
export async function saveResult(id: string, left = TRIES): Promise<Progress> {
  try {
    // Not post() from waitlist.ts: the build puts that file inside the page, and the game cannot share it.
    const answer = await fetch('/api/progress', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ result: id }), keepalive: true })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    return await answer.json() as Progress
  } catch (e) {
    if (left <= 1) throw e
    await new Promise((done) => setTimeout(done, AGAIN_MS))
    return saveResult(id, left - 1)
  }
}
