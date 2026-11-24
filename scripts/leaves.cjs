const puppeteer = require('C:\\Users\\ASUS\\AppData\\Roaming\\npm\\node_modules\\puppeteer-core')

;(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: 'new', args: ['--no-sandbox'] })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto('http://localhost:3210', { waitUntil: 'networkidle0' })
  const out = await page.evaluate(() => {
    const vis = (e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && cs.display !== 'none' && b.width > 0 && b.height > 0 }
    const leavesOf = (root) => {
      const out = []
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        if (!t.textContent.trim()) continue
        const p = t.parentElement
        if (!p || !vis(p) || p.closest('script, style, noscript')) continue
        const rg = document.createRange(); rg.selectNodeContents(t)
        for (const q of rg.getClientRects()) if (q.width > 1 && q.height > 1) out.push({ kind: 'text', tag: p.tagName, cls: p.className, left: Math.round(q.left), right: Math.round(q.right) })
      }
      for (const e of root.querySelectorAll('*')) {
        if (!vis(e) || (e.closest('svg') && e.tagName.toLowerCase() !== 'svg')) continue
        const cs = getComputedStyle(e)
        const painted = /^(IMG|SVG|CANVAS|VIDEO|PICTURE|IFRAME|INPUT|TEXTAREA|SELECT|TABLE)$/i.test(e.tagName) || e.hasAttribute('data-slot') || cs.backgroundImage !== 'none' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || ((parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0) + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0)) >= 2
        if (!painted) continue
        const b = e.getBoundingClientRect()
        if (b.width * b.height < 64 || (b.width > innerWidth * 0.97 && !/^(IMG|PICTURE|VIDEO|CANVAS|SVG)$/i.test(e.tagName) && !e.hasAttribute('data-slot'))) continue
        out.push({ kind: 'box', tag: e.tagName, cls: e.className, left: Math.round(b.left), right: Math.round(b.right) })
      }
      return out
    }
    const sections = [...document.querySelectorAll('main section')]
    return sections.map((s) => {
      const ls = leavesOf(s)
      const right = Math.max(...ls.map((x) => x.right))
      const left = Math.min(...ls.map((x) => x.left))
      const widest = ls.slice().sort((a, b) => b.right - a.right).slice(0, 4)
      return { head: (s.querySelector('h2')?.textContent || s.className).trim().slice(0, 12), left, right, span: right - left, pct: Math.round(((Math.min(right, 1440) - Math.max(left, 0)) / 1440) * 100), widest }
    })
  })
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()