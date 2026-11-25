const puppeteer = require('C:\\Users\\ASUS\\AppData\\Roaming\\npm\\node_modules\\puppeteer-core')
;(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setCookie({ name: 'vt_token', value: '2893048435501c3f856542632b84ee255050bcbbd3', domain: 'web.tbwork.cn' })
  await p.setCookie({ name: 'vt_uid', value: '2', domain: 'web.tbwork.cn' })
  const errs = []
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)) })
  await p.setViewport({ width: 1440, height: 900 })
  await p.goto('https://web.tbwork.cn/post/6', { waitUntil: 'networkidle2', timeout: 60000 })
  const r = await p.evaluate(() => {
    const q = s => document.querySelectorAll(s).length
    const ad = document.querySelector('.pd-ad')
    const body = document.querySelector('.pd__body')
    const sec = document.querySelector('.pd-c')
    return {
      ad: q('.pd-ad'), shop: q('.pd-shop'), lock: q('.pd-lock'),
      cm: q('li.pd-cm'), toggle: q('.pd-cm__toggle'), body: q('.pd__body.rt'),
      adAfterBody: !!(ad && body && (body.compareDocumentPosition(ad) & 4)),
      adBeforeComments: !!(ad && sec && (ad.compareDocumentPosition(sec) & 4)),
      bar: q('.pd__bar'), admin: q('.pd__admin')
    }
  })
  await p.click('.pd-c__write').catch(() => {})
  await new Promise(r => setTimeout(r, 300))
  const c = await p.evaluate(() => ({
    composer: document.querySelectorAll('.pd-form').length,
    tools: [...document.querySelectorAll('.pd-form__tool')].map(e => e.textContent.trim()),
  }))
  await p.evaluate(() => { const b = [...document.querySelectorAll('.pd-form__tool')].find(e => e.textContent.trim() === '@'); if (b) b.click() })
  await new Promise(r => setTimeout(r, 300))
  const at = await p.evaluate(() => ({ at: document.querySelectorAll('.pd-at').length, empty: (document.querySelector('.pd-at__empty') || {}).textContent }))
  console.log(JSON.stringify({ r, c, at, errs }, null, 1))
  await b.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
