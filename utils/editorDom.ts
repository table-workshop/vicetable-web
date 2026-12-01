/** 富文本编辑器的纯 DOM 读取工具：不持有 Vue 状态，也不发请求。 */

export type Panel = 'none' | 'image' | 'video' | 'music' | 'file' | 'link' | 'hide' | 'vip' | 'emoji' | 'mention' | 'color'

export type InlineKey = 'bold' | 'italic' | 'underline' | 'strike'

export type Pending = Record<InlineKey, boolean> & { size: string; color: string; background: string }

export type Active = {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  ul: boolean
  ol: boolean
  block: string
  size: string
  color: string
  background: string
  lineHeight: string
  align: '' | 'center' | 'right'
}

type TextSegment = { node: Text; start: number; end: number }

export const SIZE_CSS: Record<string, string> = { '2': '12px', '4': '18px', '5': '24px' }
const SIZE_KEY: Record<string, string> = { '12px': '2', '18px': '4', '24px': '5' }

const BLOCK_TAGS = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DIV|DL|FIGCAPTION|FIGURE|FOOTER|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|UL)$/

export function nodeEl(node: Node | null): Element | null {
  if (!node) return null
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
}

export function insideHost(host: HTMLElement | null, node: Node | null): boolean {
  return Boolean(host && node && host.contains(node))
}

const colorCache = new Map<string, string>()

/** 用 canvas 把 #hex / rgb() / oklch() / 颜色名统一成可比较、可入库的 sRGB */
export function normalizeColor(value: string): string {
  if (!value) return ''
  const cached = colorCache.get(value)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return value
  ctx.fillStyle = '#000'
  ctx.fillStyle = value
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  const normalized = a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`
  if (colorCache.size > 256) colorCache.clear()
  colorCache.set(value, normalized)
  return normalized
}

export function sameColor(a: string, b: string): boolean {
  return Boolean(a && b && normalizeColor(a) === normalizeColor(b))
}

export function sizeKey(value: string): string {
  const px = Math.round(Number.parseFloat(value))
  if (!Number.isFinite(px)) return '3'
  return SIZE_KEY[`${px}px`] || '3'
}

/** 取节点边缘的文本；元素边界优先落到前一个节点的末尾，避免行尾读成下一段普通文字 */
export function edgeText(node: Node | null, preferEnd: boolean): Text | null {
  if (!node) return null
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node as Text
    return text.textContent && text.textContent.replace(/\u200b/g, '').length ? text : null
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const el = node as Element
  if (el.matches('[contenteditable="false"]')) return null
  const children = el.childNodes
  for (let i = 0; i < children.length; i += 1) {
    const child = children[preferEnd ? children.length - 1 - i : i]
    const found = edgeText(child, preferEnd)
    if (found) return found
  }
  return null
}

/** 换行/块级边界：光标状态不能跨过它去读上一行/上一段的格式 */
export function isLineBoundary(node: Node | null): boolean {
  if (!(node instanceof HTMLElement)) return false
  return node.tagName === 'BR' || BLOCK_TAGS.test(node.tagName)
}

/** 选区起点可能落在元素边界；先找光标前一个有内容的文本节点 */
export function selectionProbe(host: HTMLElement, range: Range): Node | null {
  if (!range.collapsed) {
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT
        if (node.parentElement?.closest('[contenteditable="false"]')) return NodeFilter.FILTER_REJECT
        return NodeFilter.FILTER_ACCEPT
      }
    })
    if (walker.nextNode()) return walker.currentNode
  }
  const node: Node | null = range.startContainer
  let el: Element | null = null
  let offset = 0
  if (node?.nodeType === Node.TEXT_NODE) {
    const text = node as Text
    if (text.textContent && text.textContent.replace(/\u200b/g, '').length) return text
    el = text.parentElement
    if (!el) return node
    offset = Array.prototype.indexOf.call(el.childNodes, text)
  } else if (node?.nodeType === Node.ELEMENT_NODE) {
    el = node as Element
    offset = Math.min(range.startOffset, el.childNodes.length)
  } else {
    return node
  }
  const children = el.childNodes
  let probe: Text | null = null
  for (let i = offset - 1; i >= 0; i -= 1) {
    const prev = children[i]
    if (prev instanceof HTMLElement && (prev.tagName === 'BR' || BLOCK_TAGS.test(prev.tagName))) break
    probe = edgeText(prev, true)
    if (probe) break
  }
  if (!probe) {
    for (let i = offset; i < children.length; i += 1) {
      const next = children[i]
      if (next instanceof HTMLElement && next.tagName === 'BR') continue
      probe = edgeText(next, false)
      if (probe) break
    }
  }
  if (!probe && el && !BLOCK_TAGS.test(el.tagName)) {
    const parent = el.parentElement
    if (parent && host.contains(parent)) {
      const index = Array.prototype.indexOf.call(parent.childNodes, el)
      for (let i = index - 1; i >= 0; i -= 1) {
        const prev = parent.childNodes[i]
        if (prev instanceof HTMLElement && (prev.tagName === 'BR' || BLOCK_TAGS.test(prev.tagName))) break
        probe = edgeText(prev, true)
        if (probe) break
      }
      if (!probe) {
        for (let i = index + 1; i < parent.childNodes.length; i += 1) {
          const next = parent.childNodes[i]
          if (next instanceof HTMLElement && next.tagName === 'BR') continue
          probe = edgeText(next, false)
          if (probe) break
        }
      }
    }
  }
  return probe || el
}

export function inlineState(node: Node | null): { bold: boolean; italic: boolean } {
  const el = nodeEl(node)
  if (!el) return { bold: false, italic: false }
  const style = getComputedStyle(el)
  return {
    bold: Number.parseInt(style.fontWeight, 10) >= 600 || Boolean(el.closest('b,strong')),
    italic: style.fontStyle === 'italic' || Boolean(el.closest('i,em'))
  }
}

export function explicitColor(host: HTMLElement | null, node: Node | null): string {
  let el = nodeEl(node)
  while (el && el !== host) {
    if (el instanceof HTMLElement) {
      if (el.style.color) return getComputedStyle(el).color
      const attr = el.tagName === 'FONT' ? el.getAttribute('color') : ''
      if (attr) return getComputedStyle(el).color
    }
    el = el.parentElement
  }
  return ''
}

export function explicitFontSize(host: HTMLElement | null, node: Node | null): string {
  let el = nodeEl(node)
  while (el && el !== host) {
    if (el instanceof HTMLElement && el.style.fontSize) return getComputedStyle(el).fontSize
    if (el instanceof HTMLElement && el.tagName === 'FONT' && el.getAttribute('size')) return getComputedStyle(el).fontSize
    el = el.parentElement
  }
  return ''
}

function ownDecorations(el: HTMLElement): { underline: boolean; strike: boolean } {
  const tag = el.tagName
  const style = el.getAttribute('style') || ''
  return {
    underline: tag === 'U' || el.classList.contains('ce-u') || el.classList.contains('rt-u') || /text-decoration(?:-line)?\s*:[^;]*underline/i.test(style),
    strike: /^(S|STRIKE|DEL)$/.test(tag) || el.classList.contains('ce-s') || el.classList.contains('rt-s') || /text-decoration(?:-line)?\s*:[^;]*line-through/i.test(style)
  }
}

export function decorationState(host: HTMLElement | null, node: Node | null): { underline: boolean; strike: boolean } {
  let el = nodeEl(node)
  let underline = false
  let strike = false
  while (el && el !== host) {
    if (el instanceof HTMLElement) {
      const marks = ownDecorations(el)
      underline ||= marks.underline
      strike ||= marks.strike
    }
    el = el.parentElement
  }
  return { underline, strike }
}

// 浏览器会把整行的 text-decoration 画成一整条线，行内普通文字也会被连上。
// 编辑器内改用边框/背景绘制，避免关闭格式后同一行仍被下划线或删除线覆盖。
export function normalizeMarks(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('u,s,strike,del,.rt-u,.rt-s,[style*="text-decoration"]').forEach((el) => {
    const marks = ownDecorations(el)
    if (marks.underline) el.classList.add('ce-u')
    else el.classList.remove('ce-u')
    if (marks.strike) el.classList.add('ce-s')
    else el.classList.remove('ce-s')
    el.classList.remove('rt-u', 'rt-s')
    if (!el.className) el.removeAttribute('class')
    el.style.removeProperty('text-decoration')
    el.style.removeProperty('text-decoration-line')
    if (!el.getAttribute('style')) el.removeAttribute('style')
  })
}

export function denormalizeMarks(root: HTMLElement | DocumentFragment) {
  root.querySelectorAll<HTMLElement>('.ce-u,.ce-s,.rt-u,.rt-s').forEach((el) => {
    const decoration: string[] = []
    if (el.classList.contains('ce-u') || el.classList.contains('rt-u')) decoration.push('underline')
    if (el.classList.contains('ce-s') || el.classList.contains('rt-s')) decoration.push('line-through')
    el.style.textDecoration = decoration.join(' ')
    el.classList.remove('ce-u', 'ce-s', 'rt-u', 'rt-s')
    if (!el.className) el.removeAttribute('class')
    if (!el.getAttribute('style')) el.removeAttribute('style')
  })
}

export function previousInlineText(host: HTMLElement, node: Text): Text | null {
  let prev: Node | null = node.previousSibling
  while (prev) {
    if (isLineBoundary(prev)) return null
    const text = edgeText(prev, true)
    if (text) return text
    prev = prev.previousSibling
  }
  let box: HTMLElement | null = node.parentElement
  while (box && box !== host) {
    if (BLOCK_TAGS.test(box.tagName)) return null
    let sibling: Node | null = box.previousSibling
    while (sibling) {
      if (isLineBoundary(sibling)) return null
      const text = edgeText(sibling, true)
      if (text) return text
      sibling = sibling.previousSibling
    }
    box = box.parentElement
  }
  return null
}

export function hasFormatting(host: HTMLElement | null, node: Node | null): boolean {
  if (!node) return false
  const inline = inlineState(node)
  const mark = decorationState(host, node)
  return Boolean(inline.bold || inline.italic || mark.underline || mark.strike || explicitColor(host, node) || explicitFontSize(host, node))
}

export function selectedTextSegments(host: HTMLElement, range: Range): TextSegment[] {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT
      if (node.parentElement?.closest('[contenteditable="false"]')) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }
  })
  const segments: TextSegment[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    const start = node === range.startContainer ? range.startOffset : 0
    const end = node === range.endContainer ? range.endOffset : node.length
    if (start < end) segments.push({ node, start, end })
  }
  return segments
}

export function pendingLineLimit(host: HTMLElement, span: HTMLElement): { end: Node; offset: number } | null {
  let block = nodeEl(span)?.closest('h1,h2,h3,h4,p,li,blockquote,div') as HTMLElement | null
  if (block === host) block = null
  if (block && host.contains(block)) return { end: block, offset: block.childNodes.length }
  let root: Node = span
  while (root.parentNode && root.parentNode !== host) root = root.parentNode
  let next = root.nextSibling
  while (next) {
    const el = next.nodeType === Node.ELEMENT_NODE ? (next as HTMLElement) : null
    if (el && (el.tagName === 'BR' || /^(DIV|P|LI|BLOCKQUOTE|H[1-4])$/.test(el.tagName))) break
    next = next.nextSibling
  }
  return { end: host, offset: next ? Array.prototype.indexOf.call(host.childNodes, next) : host.childNodes.length }
}
