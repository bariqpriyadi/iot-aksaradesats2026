/*
 * Mock ESP32: a tiny HTTP server that answers the device API (docs/API.md)
 * with the same simulator the demo build uses. Lets the app be developed and
 * tested over real HTTP before the hardware exists.
 *
 *   pnpm mock:esp                      → API on http://localhost:8787
 *   pnpm mock:esp --fresh              → start as a never-configured unit (setup mode)
 *   pnpm mock:esp --serve firmware-data → also serve the device build, like the ESP does
 *   PORT=9000 pnpm mock:esp
 *
 * No dependencies: Node 22.18+ runs this TypeScript file directly.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { createSimulator } from '../src/api/simulator.ts'

const args = process.argv.slice(2)
const flag = (name: string) => args.includes(name)
const option = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const port = Number(process.env.PORT ?? option('--port') ?? 8787)
const serveDir = option('--serve') ? resolve(option('--serve')!) : null
const sim = createSimulator({ setupMode: flag('--fresh') })

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((done) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 16_384) req.destroy() // the ESP has a small buffer too
    })
    req.on('end', () => {
      try {
        done(raw ? JSON.parse(raw) : undefined)
      } catch {
        done(undefined)
      }
    })
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    // Lets `pnpm dev` on another port call this server directly if needed.
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  })
  res.end(JSON.stringify(body))
}

/** Static files like the ESP serves them: prefer the .gz copy, fall back to index.html. */
async function serveStatic(req: IncomingMessage, res: ServerResponse, dir: string) {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  let rel = normalize(urlPath).replace(/^([/\\])+/, '')
  if (rel === '' || rel.endsWith('/')) rel += 'index.html'
  const file = join(dir, rel)
  if (!file.startsWith(dir)) return send(res, 403, { error: 'forbidden' })

  for (const [candidate, gz] of [
    [file + '.gz', true],
    [file, false],
    [join(dir, 'index.html.gz'), true],
    [join(dir, 'index.html'), false],
  ] as const) {
    try {
      if (!(await stat(candidate)).isFile()) continue
      const data = await readFile(candidate)
      const type = TYPES[extname(gz ? candidate.slice(0, -3) : candidate)] ?? 'application/octet-stream'
      const hashed = /assets[/\\]/.test(candidate)
      res.writeHead(200, {
        'Content-Type': type,
        ...(gz ? { 'Content-Encoding': 'gzip' } : {}),
        'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
      res.end(data)
      return
    } catch {
      /* try next */
    }
  }
  send(res, 404, { error: 'not_found' })
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  if (req.method === 'OPTIONS') return send(res, 204, null)

  if (path.startsWith('/api/') || path === '/api') {
    const body = req.method === 'GET' ? undefined : await readBody(req)
    const auth = req.headers.authorization
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null
    const out = sim.handle({ method: req.method ?? 'GET', path, body, token })
    console.log(`${req.method} ${path} → ${out.status}`)
    return send(res, out.status, out.body)
  }

  if (serveDir) return serveStatic(req, res, serveDir)
  send(res, 404, { error: 'not_found', message: 'Mock ESP: only /api/* is served (add --serve <dir> for the UI)' })
})

server.listen(port, '0.0.0.0', () => {
  console.log(`Mock ESP32 on http://localhost:${port}`)
  console.log(`  API:   http://localhost:${port}/api/status`)
  if (serveDir) console.log(`  UI:    http://localhost:${port}/  (from ${serveDir})`)
  console.log(`  Mode:  ${flag('--fresh') ? 'setup (fresh unit)' : 'configured unit'} · PIN bawaan 2468`)
})
