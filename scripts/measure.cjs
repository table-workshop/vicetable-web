const puppeteer = require('C:\\Users\\ASUS\\AppData\\Roaming\\npm\\node_modules\\puppeteer-core')

;(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || undefined,
    headless: 'new',
    args: ['--no-sandbox']
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(process.env.URL || 'http://localhost:3210', { waitUntil: 'networkidle0' })
  const out = await page.evaluate(() => {
    const rows = []
    document.querySelectorAll('main section').forEach((s) => {
      const b = s.getBoundingClientRect()
      const kids = [...s.children].map((k) => {
        const kb = k.getBoundingClientRect()
        return { tag: k.tagName.toLowerCase(), cls: k.className, w: Math.round(kb.width), h: Math.round(kb.height) }
      })
      const deepest = [...s.querySelectorAll('.pc')].slice(0, 3).map((k) => {
        const kb = k.getBoundingClientRect()
        return Math.round(kb.width)
      })
      rows.push({
        cls: s.className,
        w: Math.round(b.width),
        h: Math.round(b.height),
        head: (s.querySelector('h2, h1')?.textContent || '').trim().slice(0, 20),
        kids,
        pc: deepest
      })
    })
    return { vw: innerWidth, rows }
  })
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()