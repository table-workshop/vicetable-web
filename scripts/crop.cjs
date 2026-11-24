const puppeteer = require('C:\\Users\\ASUS\\AppData\\Roaming\\npm\\node_modules\\puppeteer-core')

;(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: 'new', args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const W = Number(process.env.W || 1440)
  await page.setViewport({ width: W, height: Number(process.env.H || 900), deviceScaleFactor: 1 })
  await page.goto(process.env.URL || 'http://localhost:3210', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 2500))
  const target = process.env.SEL || '#latest'
  const el = await page.$(target)
  if (el) {
    const box = await el.boundingBox()
    await page.screenshot({
      path: process.env.OUT || 'D:/Table Workshop GTA6 APP/web/_crop.png',
      clip: { x: 0, y: box.y, width: W, height: Math.min(box.height, Number(process.env.CLIPH || 2200)) }
    })
    console.log('shot', box.y, box.height)
  } else console.log('no element')
  await browser.close()
})()