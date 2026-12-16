// Renders every Float Lab combo from the 3D scene to a transparent WebP in
// float-lab/img/, named float-<float>-<boost>-<crown>.webp.
//
//   npm run dev                      # in another terminal
//   node scripts/render-floats.mjs [base-url] [only-combo]
//
// Needs Playwright with Chromium (not a project dependency).
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://localhost:5173/'
const ONLY = process.argv[3] // e.g. "choc-milo-cream" to render one
const OUT = new URL('../float-lab/img/', import.meta.url)
const FLOATS = ['van', 'choc']
const BOOSTS = ['none', 'milo', 'gula', 'pandan']
const CROWNS = ['none', 'cream', 'biscuit']

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
// Same 220:360 shape as the old SVG, at 2x for sharp screens.
const page = await browser.newPage({ viewport: { width: 240, height: 393 }, deviceScaleFactor: 2 })
page.on('pageerror', (e) => console.error('page error:', e.message))

for (const f of FLOATS) for (const b of BOOSTS) for (const c of CROWNS) {
  const name = `${f}-${b}-${c}`
  if (ONLY && ONLY !== name) continue
  await page.goto(`${BASE}?shot=1&f=${f}&b=${b}&c=${c}`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 })
  const png = await page.screenshot({ omitBackground: true })
  const webp = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    c.getContext('2d').drawImage(img, 0, 0)
    return c.toDataURL('image/webp', 0.86).split(',')[1]
  }, png.toString('base64'))
  const buf = Buffer.from(webp, 'base64')
  writeFileSync(new URL(`float-${name}.webp`, OUT), buf)
  console.log(`float-${name}.webp`, Math.round(buf.length / 1024) + ' KB')
}
await browser.close()
