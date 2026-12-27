// Puts the pictures and fonts of the last build on jsDelivr: bun run build && bun run cdn. Then commit cdn.json.
// A picture that is not in cdn.json comes from our server, so nothing breaks if you forget this.
// They live in a commit of their own, because jsDelivr refuses the whole repo. Its tag keeps it: never delete a cdn-pictures tag.
import { execFileSync } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'

/** Seen first on the landing, or used where a failed picture has no backup. */
const STAY = /^(hero|night|online|filete)/
const git = (args, input) => execFileSync('git', args, { input, encoding: 'utf8' }).trim()

const files = readdirSync('dist/assets').filter((f) => /\.(webp|woff2)$/.test(f) && !STAY.test(f)).sort()
if (!files.length) throw new Error('No pictures in dist/assets. Run the build first')
const tree = git(['mktree'], files.map((f) => `100644 blob ${git(['hash-object', '-w', `dist/assets/${f}`])}\t${f}\n`).join(''))
const commit = git(['commit-tree', tree, '-m', 'Pictures and fonts for the CDN'])
const tag = `cdn-pictures-${commit.slice(0, 8)}`
git(['tag', tag, commit])
git(['push', 'origin', `refs/tags/${tag}`])
writeFileSync('cdn.json', `${JSON.stringify({ commit, files }, null, 2)}\n`)
console.log(`${files.length} files are on ${tag}`)
