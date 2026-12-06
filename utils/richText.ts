/**
 * 帖子 / 评论正文渲染：逐条对齐 App pages/forum/info.vue 的 markExpand（1298-1485）。
 *
 * App 的做法是「字符串替换 + 直接 v-html」，因为 mp-html 会自己兜住脏 HTML。
 * 网页端没有那一层，所以这里做两件事：
 *   1) sanitizeRich 先把用户 HTML 过成白名单（标签、href/src 协议、去掉 on*，保留排版 style）；
 *   2) markExpand 再按 App 的十二条规则生成受控标签。
 * 顺序与 App 一致：getInfo() 里先设 authorId，再渲染，因为 [hide]/[vip] 依赖作者与权限。
 */
import { owoAll } from '~/utils/owo'
import { renderMarkdown } from '~/utils/markdown'
import { clipText } from '~/utils/text'
import { MENTION_RE } from '~/utils/mention'

export type RichCtx = {
  /** 我是否已经评论过（解锁 [hide]） */
  isComment: boolean
  /** 我是否是会员（解锁 [vip]） */
  isVip: boolean
  /** 我是否是本帖作者 */
  isAuthor: boolean
  /** 我在本圈的权限（>=1 可看隐藏内容） */
  purview: number
  /** @[uid] → 昵称 */
  names?: Record<string, string>
  /** 正文是 Markdown（App `isMd == 1`，先转 HTML 再过白名单） */
  markdown?: boolean
}

const ALLOWED = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'h1', 'h2', 'h3', 'h4',
  'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'video', 'audio', 'code', 'pre',
  'span', 'div', 'hr', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
])

const VOID = new Set(['br', 'hr', 'img'])

const ATTR_OK: Record<string, string[]> = {
  a: ['href'],
  img: ['src', 'alt'],
  video: ['src', 'poster'],
  audio: ['src'],
  p: ['style'],
  span: ['style'],
  div: ['style'],
  h1: ['style'],
  h2: ['style'],
  h3: ['style'],
  h4: ['style'],
  li: ['style'],
  blockquote: ['style']
}

/**
 * 只留下工具栏能产出的排版样式。白名单按属性逐个校验，`url()`、`expression`、
 * `position` 这类能越出正文盒子的值一律丢掉；颜色/字号同时收 CSS 关键字与数值。
 */
const STYLE_OK: Record<string, (value: string) => boolean> = {
  color: (v) => /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(v),
  'background-color': (v) => /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(v),
  'font-size': (v) => /^(\d{1,2}(\.\d+)?(px|pt|em|rem|%)|xx-small|x-small|small|medium|large|x-large|xx-large)$/i.test(v),
  'font-weight': (v) => /^(normal|bold|bolder|lighter|[1-9]00)$/i.test(v),
  'font-style': (v) => /^(normal|italic|oblique)$/i.test(v),
  'text-decoration': (v) => /^(none|underline|line-through|underline line-through)$/i.test(v),
  'text-decoration-line': (v) => /^(none|underline|line-through|underline line-through)$/i.test(v),
  'text-align': (v) => /^(left|center|right|justify)$/i.test(v),
  'line-height': (v) => /^(normal|\d+(\.\d+)?|\d+(\.\d+)?(px|em|rem|%))$/i.test(v),
  'margin-left': (v) => /^\d+(\.\d+)?(px|em|rem|%)$/i.test(v)
}

function safeStyle(raw: string): string {
  const out: string[] = []
  for (const part of raw.split(';')) {
    const at = part.indexOf(':')
    if (at < 0) continue
    const prop = part.slice(0, at).trim().toLowerCase()
    const value = part.slice(at + 1).trim()
    const check = STYLE_OK[prop]
    if (!check || !check(value)) continue
    out.push(`${prop}: ${value}`)
  }
  return out.join('; ')
}

/**
 * 原生 text-decoration 会横跨整个 line box：同一行后输入的普通文字也会被划线。
 * 给带下划线/删除线的标签补一个受控 class，网页端改用 border/background 逐字绘制。
 */
function decorationClasses(tag: string, style: string): string[] {
  const classes: string[] = []
  const lines: string[] = []
  for (const m of style.matchAll(/text-decoration(?:-line)?\s*:\s*([^;]+)/gi)) lines.push(m[1])
  const explicit = lines.length > 0
  const value = lines.join(' ').toLowerCase()
  const underline = explicit ? /\bunderline\b/.test(value) : tag === 'u'
  const strike = explicit ? /\bline-through\b/.test(value) : tag === 's' || tag === 'strike' || tag === 'del'
  if (underline) classes.push('rt-u')
  if (strike) classes.push('rt-s')
  return classes
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function safeUrl(raw: string): string {
  const v = String(raw || '').trim()
  if (!v) return ''
  if (/^(https?:)?\/\//i.test(v)) return v.startsWith('//') ? `https:${v}` : v
  if (v.startsWith('/')) return v
  return ''
}

/** 用户 HTML → 白名单 HTML（去 on* / 脚本 / 外链协议外的 href；排版样式按白名单保留） */
export function sanitizeRichHtml(html: string): string {
  const src = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  return src.replace(/<[^>]+>|([^<]+)/g, (match, text: string | undefined) => {
    if (text !== undefined) return text
    const m = match.match(/^<\/?\s*([a-zA-Z0-9]+)/)
    if (!m) return ''
    const tag = m[1].toLowerCase()
    if (!ALLOWED.has(tag)) return ''
    const isClose = /^<\//.test(match)
    if (isClose) return `</${tag}>`
    const selfClose = VOID.has(tag)
    const attrs: string[] = []
    let styleValue = ''
    for (const key of ATTR_OK[tag] || []) {
      const found = match.match(new RegExp(`\\s${key}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'))
      if (!found) continue
      const value = found[2] ?? found[3] ?? ''
      if (key === 'style') {
        styleValue = value
        const clean = escapeHtml(safeStyle(value))
        if (clean) attrs.push(`style="${clean}"`)
        continue
      }
      const clean = escapeHtml(key === 'alt' ? value : safeUrl(value))
      if (!clean) continue
      attrs.push(`${key}="${clean}"`)
    }
    const marks = decorationClasses(tag, styleValue)
    if (marks.length) attrs.push(`class="${marks.join(' ')}"`)
    if (tag === 'img' && !attrs.some((a) => a.startsWith('src='))) return ''
    return `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}${selfClose ? ' />' : '>'}`
  })
}

/** App 把正文换行编码成 `||rn||`（edit/addPost.vue:1468 发送前），读取侧统一还原成真换行 */
function decodeNewlines(raw: string): string {
  return String(raw || '').replace(/\|\|rn\|\|/g, '\n')
}

/** <p>a</p><p>b</p> / <br> → 纯文本多行（App decodeBlockText） */
function decodeBlockText(raw: string): string {
  return String(raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<\/?p[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .trim()
}

/** 从「名称: xxx / 链接: yyy」里取字段（App pickValue） */
function pickValue(text: string, keys: string[]): string {
  const lines = String(text || '').split(/\n+/)
  for (const line of lines) {
    // 媒体占位图写成 `src=…|poster=…|type=video`，也用 `=` 分隔；
    // 取最先出现的分隔符，避免把 `https:` 当成键。
    const idx = line.search(/[:：=]/)
    if (idx < 0) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    if (keys.some((k) => key === k.toLowerCase())) return line.slice(idx + 1).trim()
  }
  return ''
}

function firstUrl(text: string): string {
  const m = String(text || '').match(/https?:\/\/[^\s'"<>]+/i)
  return m ? m[0] : ''
}

function fileCard(name: string, url: string, pw: string): string {
  const title = escapeHtml(name || '附件')
  const href = safeUrl(url)
  const code = pw && pw !== '无' ? `<span class="rt-card__pw">提取码 ${escapeHtml(pw)}</span>` : ''
  return `<div class="rt-card"><span class="rt-card__name">${title}</span>${code}${
    href ? `<a class="rt-card__get" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">下载</a>` : ''
  }</div>`
}

function audioBlock(src: string, poster: string, name: string, author: string): string {
  const href = safeUrl(src)
  if (!href) return ''
  const cover = safeUrl(poster)
  return `<figure class="rt-audio">${
    cover ? `<img class="rt-audio__cover" src="${escapeHtml(cover)}" alt="" loading="lazy" />` : ''
  }<figcaption class="rt-audio__meta"><span class="rt-audio__name">${escapeHtml(name || '音频')}</span>${
    author ? `<span class="rt-audio__author">${escapeHtml(author)}</span>` : ''
  }</figcaption><audio controls preload="none" src="${escapeHtml(href)}"></audio></figure>`
}

/** 表情：147 个代号 → 行内图（App markExpand 第 10 步）。owoAll 每次都是新数组，不用再拷一层 */
const EMOJI = owoAll().sort((a, b) => b.code.length - a.code.length)

function emojiInText(text: string): string {
  let out = text
  for (const item of EMOJI) {
    if (out.indexOf(item.code) === -1) continue
    const img = `<img class="rt-emoji" src="${escapeHtml(item.icon)}" alt="${escapeHtml(item.text)}" loading="lazy" />`
    out = out.split(item.code).join(img)
  }
  return out
}

/** 只在文本节点里替换，避免破坏标签属性 */
function mapTextNodes(html: string, fn: (text: string) => string): string {
  return html.replace(/<[^>]+>|[^<]+/g, (chunk) => (chunk.startsWith('<') ? chunk : fn(chunk)))
}

/** 裸链接自动成 a（App markExpand 第 11 步）；跳过 src=/poster= 与已有 a 内文本 */
function linkify(html: string): string {
  let inAnchor = false
  return html.replace(/<[^>]+>|[^<]+/g, (chunk) => {
    if (chunk.startsWith('<')) {
      if (/^<a\b/i.test(chunk)) inAnchor = true
      else if (/^<\/a>/i.test(chunk)) inAnchor = false
      return chunk
    }
    if (inAnchor) return chunk
    return chunk.replace(/(^|[\s(])(https?:\/\/[^\s'"<>）)]+)/g, (_, pre: string, url: string) => {
      const tail = url.replace(/[.,;:!?]+$/, '')
      const rest = url.slice(tail.length)
      const href = escapeHtml(tail)
      return `${pre}<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">${href}</a>${rest}`
    })
  })
}

/** @[uid] → 深蓝 @昵称（App renderMentionsInHtml，色值 #1565c0） */
function mentions(html: string, names: Record<string, string> = {}): string {
  return mapTextNodes(html, (text) =>
    text.replace(MENTION_RE, (_, id: string) => {
      const label = names[id] || `用户${id}`
      return `<a class="rt-mention" href="/user/${id}">@${escapeHtml(label)}</a>`
    })
  )
}

/**
 * 正文渲染主入口：sanitize → markExpand 十二条 → 表情 → 链接 → @提及。
 * App 是 `mp-html` 直接吃字符串；网页端输出受控 HTML 给 v-html。
 */
export function renderRich(raw: string, ctx: RichCtx): string {
  const canSeeHidden = ctx.isComment || ctx.isAuthor || ctx.purview >= 1
  const canSeeVip = ctx.isVip || ctx.isAuthor || ctx.purview >= 1

  const decoded = decodeNewlines(raw)
  /**
   * 网页表单发的是纯文本 + `||rn||`，一个标签都没有；HTML 会把 `\n` 折叠成空格，
   * 而 `.pd__body`（assets/css/03-post.css:120）没有 `white-space: pre-wrap`。
   * 所以「整段没有任何标签」时按纯文本处理，换行转 `<br />`。
   * 有标签的 App 富文本帖不动：它自己带 `<p>`，且转 br 会破坏 `<pre>` / `<code>` 里的空白。
   */
  const source =
    !ctx.markdown && !/<[a-z!/]/i.test(decoded) ? decoded.replace(/\r?\n/g, '<br />') : decoded
  let html = sanitizeRichHtml(ctx.markdown ? renderMarkdown(source) : source)

  // 代码块里的 URL、[hide]、表情代号、@ 都是代码内容，不能被下面的协议/表情/链接/@ 改写。
  // 先换成私有区占位符，等所有文本处理完再原样放回。
  const codeBlocks: string[] = []
  html = html.replace(/<pre\b[\s\S]*?<\/pre>/gi, (block) => {
    const token = `\uE000rt-code-${codeBlocks.length}\uE001`
    codeBlocks.push(block)
    return token
  })

  // 1 [link]文本|链接[/link]
  html = html.replace(/\[link\]([\s\S]*?)\[\/link\]/gi, (_, body: string) => {
    const plain = decodeBlockText(body)
    const url = safeUrl(pickValue(plain, ['链接', 'url', 'URL']) || firstUrl(plain))
    const label = pickValue(plain, ['文本', '标题', 'text', 'label']) || plain.split('\n')[0]
    if (!url) return escapeHtml(plain)
    return `<a class="rt-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(
      label || url
    )}</a>`
  })

  // 2 [music]…[/music]
  html = html.replace(/\[music\]([\s\S]*?)\[\/music\]/gi, (_, body: string) => {
    const plain = decodeBlockText(body)
    return audioBlock(
      pickValue(plain, ['音乐链接', '音频链接', '链接', 'src', 'url', 'URL']) || firstUrl(plain),
      pickValue(plain, ['封面', 'cover', 'poster']),
      pickValue(plain, ['名称', '歌名', 'name', 'title']),
      pickValue(plain, ['作者', '歌手', 'author'])
    )
  })

  // 3 [file]…[/file]
  html = html.replace(/\[file\]([\s\S]*?)\[\/file\]/gi, (_, body: string) => {
    const plain = decodeBlockText(body)
    return fileCard(
      pickValue(plain, ['名称', '文件名', 'name', 'title']),
      pickValue(plain, ['附件链接', '下载链接', '链接', 'url', 'URL']) || firstUrl(plain),
      pickValue(plain, ['提取码', '密码', 'pw', 'code'])
    )
  })

  // 4-7 alt="…|type=video|url|audio|file" 的媒体占位图
  html = html.replace(/<img\b[^>]*alt="([^"]*)"[^>]*>/gi, (whole: string, alt: string) => {
    if (!/type\s*=/i.test(alt)) return whole
    const lines = alt.replace(/\|/g, '\n')
    const type = (pickValue(lines, ['type']) || '').toLowerCase()
    if (type === 'video') {
      const src = safeUrl(pickValue(lines, ['src']))
      const poster = safeUrl(pickValue(lines, ['poster']))
      if (!src) return ''
      return `<video class="rt-video" controls preload="metadata" playsinline src="${escapeHtml(src)}"${
        poster ? ` poster="${escapeHtml(poster)}"` : ''
      }></video>`
    }
    if (type === 'url') {
      const href = safeUrl(pickValue(lines, ['src']) || firstUrl(alt))
      const text = pickValue(lines, ['text']) || href
      if (!href) return ''
      return `<a class="rt-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(
        text
      )}</a>`
    }
    if (type === 'audio') {
      return audioBlock(
        pickValue(lines, ['src']) || firstUrl(alt),
        pickValue(lines, ['poster']),
        pickValue(lines, ['name']),
        pickValue(lines, ['author'])
      )
    }
    if (type === 'file') {
      return fileCard(
        pickValue(lines, ['name']),
        pickValue(lines, ['src']) || firstUrl(alt),
        pickValue(lines, ['pw'])
      )
    }
    return whole
  })

  // 8 [hide]…[/hide]
  html = html.replace(/\[hide\]([\s\S]*?)\[\/hide\]/gi, (_, body: string) =>
    canSeeHidden
      ? `<div class="rt-hidden">${body}</div>`
      : '<p class="rt-locked">该内容评论后显示</p>'
  )

  // 9 [vip]…[/vip]
  html = html.replace(/\[vip\]([\s\S]*?)\[\/vip\]/gi, (_, body: string) =>
    canSeeVip ? `<div class="rt-vip">${body}</div>` : '<p class="rt-locked rt-locked--vip">该内容仅会员可查看</p>'
  )

  // 10 表情
  html = mapTextNodes(html, emojiInText)
  // 11 裸链接
  html = linkify(html)
  // 12 @提及
  html = mentions(html, ctx.names)

  // 还原代码块：占位符不参与表情/链接/@ 替换，代码里的内容保持原样。
  html = html.replace(/\uE000rt-code-(\d+)\uE001/g, (_, index: string) => codeBlocks[Number(index)] || '')

  return html
}

/**
 * 列表/摘要里绝不展开锁定块正文。
 * 上游 postList 会把标签和方括号一起剥掉，正文只剩 `vip…/vip`、`hide…/hide`
 * 这种旧协议（见 App utils/contentPreview.js），所以带不带方括号都要拦。
 */
function redactLockedBlocks(raw: string): string {
  const text = String(raw || '')
    .replace(/&#91;/gi, '[')
    .replace(/&#93;/gi, ']')
    .replace(/&lbrack;/gi, '[')
    .replace(/&rbrack;/gi, ']')
    .replace(/［/g, '[')
    .replace(/］/g, ']')
  return text
    .replace(/\[hide\]([\s\S]*?)\[\/hide\]/gi, '(该内容评论后显示！)')
    .replace(/\[vip\]([\s\S]*?)\[\/vip\]/gi, '(该内容仅会员可查看！)')
    .replace(/\bhide([\s\S]*?)\/hide\b/gi, '(该内容回复后可见)')
    .replace(/\bvip([\s\S]*?)\/vip\b/gi, '(该内容仅会员可见)')
}

/** 正文纯文本（用于 SEO / 摘要）；锁定块只留提示，不透出正文 */
export function richToText(raw: string, names: Record<string, string> = {}): string {
  const text = redactLockedBlocks(decodeBlockText(decodeNewlines(raw)))
  return text.replace(MENTION_RE, (_, id: string) => `@${names[id] || `用户${id}`}`)
}

/**
 * 纯文本 → 上游认的 HTML。App 的编辑器提交的是 `<p>…</p>`，
 * 编辑器的协议块与外链行内文本仍要先转义 `& < >`、换行写 `<br />`，与 App 的 `decodeBlockText` 逆运算。
 * 只用于「用户刚敲进去的纯文本」，别再拿它处理已带标签的正文（那会被二次转义）。
 */
export function plainToHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r\n/g, '\n')
    .replace(/\n/g, '<br />')
}

/** 富文本转纯文本后按字数截断，列表卡片的标题都用它（截断本身在 `utils/text`） */
export function cutText(raw: string | undefined, max: number): string {
  return clipText(richToText(raw || ''), max)
}

/**
 * 评论正文渲染：对齐 App `utils/cuEditorUtil.js:648 renderCommentForDisplay`
 * —— 解实体 → 去标签（评论只留纯文本）→ 丢空行 → 提及 → 表情 → 换行转 br。
 * 不做 sanitizeRich：评论在 App 里也是「纯文本 + 表情图」，没有富文本结构。
 */
export function renderComment(raw: string, names: Record<string, string> = {}): string {
  let text = decodeNewlines(String(raw || '')).replace(/\r\n/g, '\n')
  text = text
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
  text = text.replace(/<\/?(style|script|link|iframe|object|embed|meta|base|form|svg|math|head|body|html)\b[^>]*>/gi, '')
  text = text.replace(/<[^>]*>/g, '')
  text = text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .join('\n')
  let html = escapeHtml(text)
  html = emojiInText(html)
  html = mentions(html, names)
  return html.replace(/\n/g, '<br />')
}

/** 评论纯文本（列表摘要 / 复制）；提及按 names 转成可读名字，避免复制出 @[uid] */
export function commentToText(raw: string, names: Record<string, string> = {}): string {
  return String(raw || '')
    .replace(/\|\|rn\|\|/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(MENTION_RE, (_, id: string) => `@${names[id] || `用户${id}`}`)
    .trim()
}