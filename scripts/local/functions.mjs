// Runs the real Edge Functions from supabase/functions on this computer. They are written for Deno:
// the few things they take from it are replaced here. Nothing leaves the computer, emails included.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), ready = new Map()
export const outbox = [] // what would have been emailed

const real = globalThis.fetch
globalThis.fetch = async (url, options) => {
  if (!String(url?.url ?? url).startsWith('https://api.resend.com/')) return real(url, options)
  outbox.push(JSON.parse(options.body))
  return Response.json({ id: `local-${outbox.length}` })
}

async function load(name, env) {
  const { build } = req('esbuild')
  const { outputFiles: [file] } = await build({
    entryPoints: [join(here, '..', '..', 'supabase/functions', name, 'index.ts')], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent',
    banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(import.meta.url)});` },
    plugins: [{ name: 'deno', setup(b) {
      b.onResolve({ filter: /^https:\/\/deno\.land\/std.*server\.ts$/ }, () => ({ path: 'serve', namespace: 'deno' }))
      b.onLoad({ filter: /.*/, namespace: 'deno' }, () => ({ contents: 'export const serve = handler => { globalThis.__serve(handler) }' }))
      b.onResolve({ filter: /^https:\/\/esm\.sh\/@supabase\/supabase-js/ }, () => ({ path: req.resolve('@supabase/supabase-js') }))
    } }]
  })
  globalThis.Deno = { env: { get: key => env[key] } }
  let handler
  globalThis.__serve = h => { handler = h }
  await import(`data:text/javascript;base64,${Buffer.from(file.text).toString('base64')}`)
  return handler
}

/** Calls a function as the app does. Answers { status, json }. */
export async function callFunction(name, env, headers, body) {
  if (!ready.has(name)) ready.set(name, load(name, env))
  const handler = await ready.get(name)
  const answer = await handler(new Request(`http://local/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body ?? {}) }))
  return { status: answer.status, json: await answer.json() }
}
