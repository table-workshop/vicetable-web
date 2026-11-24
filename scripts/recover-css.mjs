import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const src = fs.readdirSync(path.join(root, '.output/server/chunks/build')).find(f => f.startsWith('entry-styles') && f.endsWith('.mjs'))
const raw = fs.readFileSync(path.join(root, '.output/server/chunks/build', src), 'utf8')
const m = raw.match(/const site = '([\s\S]*?)';\s*\n/)
if (!m) throw new Error('no site string found')
const css = eval("'" + m[1] + "'")

function topLevelSelectors(file) {
  const text = fs.readFileSync(path.join(root, file), 'utf8')
  const set = new Set()
  const stack = []
  let sel = ''
  for (const ch of text) {
    if (ch === '{') {
      stack.push(sel.trim())
      sel = ''
    } else if (ch === '}') {
      const s = stack.pop()
      if (s && !stack.length && !s.startsWith('@')) set.add(normalize(s))
      sel = ''
    } else if (ch === ';' && !stack.length) {
      sel = ''
    } else {
      sel += ch
    }
  }
  return set
}
const normalize = s => s.replace(/\s+/g, ' ').replace(/\s*([,>+~])\s*/g, '$1').trim()

const baseSel = topLevelSelectors('base.css')
const tokenSel = topLevelSelectors('tokens.css')

// 切分顶层规则
const rules = []
let depth = 0
let buf = ''
for (const ch of css) {
  buf += ch
  if (ch === '{') depth++
  else if (ch === '}') {
    depth--
    if (depth === 0) { rules.push(buf); buf = '' }
  }
}
const out = []
for (const r of rules) {
  const i = r.indexOf('{')
  if (i < 0) continue
  const selector = normalize(r.slice(0, i))
  if (tokenSel.has(selector) || baseSel.has(selector)) continue
  out.push(r)
}

function pretty(rule) {
  const i = rule.indexOf('{')
  const selector = rule.slice(0, i).trim()
  const body = rule.slice(i + 1, rule.lastIndexOf('}'))
  const decls = body.split(';').map(d => d.trim()).filter(Boolean)
  return selector + ' {\n' + decls.map(d => '  ' + d + ';').join('\n') + '\n}'
}

const stamp = `/* Hallmark · shape: Split Studio · genre: atmospheric · theme: Spore (deal 3/3, seed gta6-gaming-community-web-b732·949dc48f·2026-11-23·r0) · job: join · draw: 03b3d0 · axes: photo × split × join · contrast: dark ground, one pink · fold: headline + live thread · v2.0.0
   pre-emit critique (P_H_E_S_R_V_): P profile · H hierarchy · E emphasis · S spacing · R rhythm · V voice · _ weakest: 中文显示字体靠宋体栈补强
*/
@import url("../tokens.css");
@import url("../base.css");

`

const outCss = stamp + out.map(pretty).join('\n\n') + '\n'
fs.writeFileSync(path.join(root, 'assets/site.css'), outCss, 'utf8')
console.log('rules kept', out.length, 'bytes', outCss.length)