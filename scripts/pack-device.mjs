#!/usr/bin/env node
/*
 * Turn the production build (dist/) into the folder that goes onto the ESP32's
 * flash (LittleFS): text files gzipped at max level with the original removed,
 * already-compressed files (woff2, webp, png) copied as they are.
 *
 *   node scripts/pack-device.mjs [inDir=dist] [outDir=firmware-data]
 *
 * The web server on the ESP (e.g. ESPAsyncWebServer serveStatic) sends
 * `file.gz` with `Content-Encoding: gzip` when the browser asks for `file`.
 */
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'

const [inDir = 'dist', outDir = 'firmware-data'] = process.argv.slice(2)
const GZIP = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt', '.map'])
// LittleFS on arduino-esp32 allows long names, but SPIFFS stops at 31 characters.
const SPIFFS_NAME_MAX = 31

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(p)
    else yield p
  }
}

await stat(inDir).catch(() => {
  console.error(`No ${inDir}/ folder. Run "pnpm build" first.`)
  process.exit(1)
})
await rm(outDir, { recursive: true, force: true })

let total = 0
let longNames = 0
const rows = []
for await (const file of walk(inDir)) {
  const rel = relative(inDir, file).split('\\').join('/')
  if (rel.endsWith('.map')) continue // never ship sourcemaps to the device
  const data = await readFile(file)
  const gz = GZIP.has(extname(file))
  const outRel = gz ? rel + '.gz' : rel
  const out = gz ? gzipSync(data, { level: 9 }) : data
  const dest = join(outDir, outRel)
  await mkdir(dirname(dest), { recursive: true })
  await writeFile(dest, out)
  total += out.length
  if (('/' + outRel).length > SPIFFS_NAME_MAX) longNames += 1
  rows.push([outRel, data.length, out.length])
}

rows.sort((a, b) => b[2] - a[2])
const kb = (n) => (n / 1024).toFixed(1).padStart(7) + ' KB'
console.log(`\nDevice bundle → ${outDir}/`)
for (const [name, before, after] of rows) console.log(`${kb(after)}  ${name}${before !== after ? `  (dari ${kb(before).trim()})` : ''}`)
console.log(`${kb(total)}  TOTAL\n`)
if (longNames) {
  console.log(`Catatan: ${longNames} nama file lebih dari ${SPIFFS_NAME_MAX} karakter. Aman untuk LittleFS, tidak untuk SPIFFS.\n`)
}
