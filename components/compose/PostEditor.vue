<script setup lang="ts">
/**
 * 网页发帖富文本编辑器：对齐 App `components/cu-editor` 的工具栏与正文协议。
 *
 * 原生 `contenteditable`，不引入编辑器依赖。正文 HTML 的清洗在读取时用
 * `sanitizeRichHtml`，写入时保留 App 认识的结构（strong/b/i/u/s、h1-h4、
 * ul/ol/li、blockquote、hr、img、[link]/[music]/[file]/[hide]/[vip] 文本块）。
 */
import { collectMentionUids, MENTION_RE, type MentionUser } from '~/utils/mention'
import { OWO_GROUPS, owoItems, type OwoGroupKey } from '~/utils/owo'
import { blockHtml, countEditorImages, countEditorVideos, escapeAttr, trimEmptyParagraphs } from '~/utils/postEditor'

type Panel = 'none' | 'image' | 'video' | 'music' | 'file' | 'link' | 'hide' | 'vip' | 'emoji' | 'mention' | 'color'
type VisibilityKind = 'hide' | 'vip'
type InlineKey = 'bold' | 'italic' | 'underline' | 'strike'
type Pending = Record<InlineKey, boolean> & { size: string; color: string }
type Active = { bold: boolean; italic: boolean; underline: boolean; strike: boolean; ul: boolean; ol: boolean; block: string; size: string; color: string; lineHeight: string; align: '' | 'center' | 'right' }

const SIZE_CSS: Record<string, string> = { '2': '12px', '4': '18px', '5': '24px' }
const SIZE_KEY: Record<string, string> = { '12px': '2', '18px': '4', '24px': '5' }

const props = withDefaults(
  defineProps<{ initial?: string; placeholder?: string; maxImages?: number }>(),
  { initial: '', placeholder: '输入正文内容', maxImages: 20 }
)
const emit = defineEmits<{ update: [html: string]; note: [text: string] }>()

const media = useMediaUpload()
const badges = useUserBadges()
const host = ref<HTMLElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const videoPosterInput = ref<HTMLInputElement | null>(null)
const musicInput = ref<HTMLInputElement | null>(null)
const musicPosterInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const source = ref(props.initial || '')
const panel = ref<Panel>('none')
const note = ref('')
const uploading = ref(false)
const emojiGroup = ref<OwoGroupKey>('paopao')
const active = reactive<Active>({ bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, block: 'p', size: '3', color: '', lineHeight: '1.5', align: '' })
const pending = reactive<Pending>({ bold: false, italic: false, underline: false, strike: false, size: '3', color: '' })
let pendingSpan: HTMLElement | null = null
const form = reactive({
  imageText: '',
  videoUrl: '',
  videoPoster: '',
  musicUrl: '',
  musicPoster: '',
  musicName: '',
  musicAuthor: '',
  fileName: '',
  fileUrl: '',
  fileCode: '',
  linkText: '',
  linkUrl: '',
  hideText: '',
  vipText: ''
})
const savedRange = shallowRef<Range | null>(null)
let activeFrame = 0
let activeTimer = 0
const emojiList = computed(() => owoItems(emojiGroup.value))

const EMOJI = [...owoItems('paopao'), ...owoItems('adai'), ...owoItems('alu'), ...owoItems('quyinniang')]
  .sort((a, b) => b.code.length - a.code.length)

function setNote(text: string) {
  note.value = text
  emit('note', text)
}

function nodeEl(node: Node | null): Element | null {
  if (!node) return null
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
}

function insideHost(node: Node | null): boolean {
  return Boolean(host.value && node && host.value.contains(node))
}

function resetPending() {
  pending.bold = false
  pending.italic = false
  pending.underline = false
  pending.strike = false
  pending.size = active.size || '3'
  pending.color = active.color || ''
}

function defaultColor(): string {
  return normalizeColor(host.value ? getComputedStyle(host.value).color : '') || 'rgb(232, 230, 240)'
}

function defaultFontSize(): string {
  return host.value ? getComputedStyle(host.value).fontSize : '16px'
}

const colorCache = new Map<string, string>()

/** 用 canvas 把 #hex / rgb() / oklch() / 颜色名统一成可比较、可入库的 sRGB */
function normalizeColor(value: string): string {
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

function sameColor(a: string, b: string): boolean {
  return Boolean(a && b && normalizeColor(a) === normalizeColor(b))
}

function sizeKey(value: string): string {
  const px = Math.round(Number.parseFloat(value))
  if (!Number.isFinite(px)) return '3'
  return SIZE_KEY[`${px}px`] || '3'
}

/** 取节点边缘的文本；元素边界优先落到前一个节点的末尾，避免行尾读成下一段普通文字 */
function edgeText(node: Node | null, preferEnd: boolean): Text | null {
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

const BLOCK_TAGS = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DIV|DL|FIGCAPTION|FIGURE|FOOTER|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|UL)$/

/** 选区起点可能落在元素边界；先找光标前一个有内容的文本节点 */
function selectionProbe(range: Range): Node | null {
  if (!range.collapsed) {
    const el = host.value
    if (el) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT
          if (node.parentElement?.closest('[contenteditable="false"]')) return NodeFilter.FILTER_REJECT
          return NodeFilter.FILTER_ACCEPT
        }
      })
      if (walker.nextNode()) return walker.currentNode
    }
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
    if (parent && insideHost(parent)) {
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

function inlineState(node: Node | null): { bold: boolean; italic: boolean } {
  const el = nodeEl(node)
  if (!el) return { bold: false, italic: false }
  const style = getComputedStyle(el)
  return {
    bold: Number.parseInt(style.fontWeight, 10) >= 600 || Boolean(el.closest('b,strong')),
    italic: style.fontStyle === 'italic' || Boolean(el.closest('i,em'))
  }
}

function explicitColor(node: Node | null): string {
  let el = nodeEl(node)
  while (el && el !== host.value) {
    if (el instanceof HTMLElement) {
      if (el.style.color) return getComputedStyle(el).color
      const attr = el.tagName === 'FONT' ? el.getAttribute('color') : ''
      if (attr) return getComputedStyle(el).color
    }
    el = el.parentElement
  }
  return ''
}

function explicitFontSize(node: Node | null): string {
  let el = nodeEl(node)
  while (el && el !== host.value) {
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
    underline: tag === 'U' || el.classList.contains('ce-u') || /text-decoration(?:-line)?\s*:[^;]*underline/i.test(style),
    strike: /^(S|STRIKE|DEL)$/.test(tag) || el.classList.contains('ce-s') || /text-decoration(?:-line)?\s*:[^;]*line-through/i.test(style)
  }
}

function decorationState(node: Node | null): { underline: boolean; strike: boolean } {
  let el = nodeEl(node)
  let underline = false
  let strike = false
  while (el && el !== host.value) {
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
function normalizeMarks(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('u,s,strike,del,[style*="text-decoration"]').forEach((el) => {
    const marks = ownDecorations(el)
    if (!marks.underline && !marks.strike) return
    el.classList.toggle('ce-u', marks.underline)
    el.classList.toggle('ce-s', marks.strike)
    el.classList.remove('rt-u', 'rt-s')
    el.style.removeProperty('text-decoration')
    el.style.removeProperty('text-decoration-line')
    if (!el.getAttribute('style')) el.removeAttribute('style')
  })
}

function denormalizeMarks(root: HTMLElement | DocumentFragment) {
  root.querySelectorAll<HTMLElement>('.ce-u,.ce-s').forEach((el) => {
    const decoration: string[] = []
    if (el.classList.contains('ce-u')) decoration.push('underline')
    if (el.classList.contains('ce-s')) decoration.push('line-through')
    el.style.textDecoration = decoration.join(' ')
    el.classList.remove('ce-u', 'ce-s')
    if (!el.getAttribute('style')) el.removeAttribute('style')
  })
}

function stylePendingSpan(span: HTMLElement) {
  span.style.fontWeight = pending.bold ? 'bold' : 'normal'
  span.style.fontStyle = pending.italic ? 'italic' : 'normal'
  span.classList.toggle('ce-u', pending.underline)
  span.classList.toggle('ce-s', pending.strike)
  span.style.removeProperty('text-decoration')
  span.style.removeProperty('text-decoration-line')
  span.style.fontSize = pending.size === '3' ? defaultFontSize() : (SIZE_CSS[pending.size] || defaultFontSize())
  span.style.color = pending.color || defaultColor()
}

function readPendingSpan(span: HTMLElement) {
  const weight = span.style.fontWeight
  active.bold = weight === 'bold' || Number(weight) >= 600
  active.italic = span.style.fontStyle === 'italic'
  active.underline = span.classList.contains('ce-u')
  active.strike = span.classList.contains('ce-s')
  active.size = sizeKey(getComputedStyle(span).fontSize)
  active.color = sameColor(span.style.color, defaultColor()) ? '' : span.style.color
}

function hasPendingPayload(span: HTMLElement): boolean {
  const text = (span.textContent || '').replace(/\u200b/g, '')
  return text.length > 0 || Boolean(span.querySelector('img, .ce-mention, video, audio, iframe, a'))
}

function cleanupPending() {
  const span = pendingSpan?.isConnected ? pendingSpan : (host.value?.querySelector('[data-ce-pending]') as HTMLElement | null)
  if (span) {
    if (!hasPendingPayload(span)) span.remove()
    else {
      span.classList.remove('ce-pending')
      delete span.dataset.cePending
    }
  }
  pendingSpan = null
  resetPending()
}

function pendingLineLimit(span: HTMLElement): { end: Node; offset: number } | null {
  const hostEl = host.value
  if (!hostEl) return null
  let block = nodeEl(span)?.closest('h1,h2,h3,h4,p,li,blockquote,div') as HTMLElement | null
  if (block === hostEl) block = null
  if (block && hostEl.contains(block)) return { end: block, offset: block.childNodes.length }
  let root: Node = span
  while (root.parentNode && root.parentNode !== hostEl) root = root.parentNode
  let next = root.nextSibling
  while (next) {
    const el = next.nodeType === Node.ELEMENT_NODE ? (next as HTMLElement) : null
    if (el && (el.tagName === 'BR' || /^(DIV|P|LI|BLOCKQUOTE|H[1-4])$/.test(el.tagName))) break
    next = next.nextSibling
  }
  return { end: hostEl, offset: next ? Array.prototype.indexOf.call(hostEl.childNodes, next) : hostEl.childNodes.length }
}

function caretInPending(span: HTMLElement, range: Range): boolean {
  if (span.contains(range.startContainer)) return true
  const parent = span.parentNode
  const limit = pendingLineLimit(span)
  if (!parent || !limit) return false
  const tail = document.createRange()
  tail.setStartAfter(span)
  tail.setEnd(limit.end, limit.offset)
  if (tail.toString().replace(/[\s\u200b]/g, '')) return false
  const index = Array.prototype.indexOf.call(parent.childNodes, span)
  if (range.startContainer === parent && range.startOffset >= index + 1) return true
  try {
    const gap = document.createRange()
    gap.setStart(range.startContainer, range.startOffset)
    gap.setEnd(parent, index)
    return !gap.toString().replace(/[\s\u200b]/g, '')
  } catch {
    return false
  }
}

function focusPending(span: HTMLElement) {
  const marker = span.firstChild
  if (!marker) return
  const sel = window.getSelection()
  if (!sel) return
  const after = document.createRange()
  after.setStart(marker, 1)
  after.collapse(true)
  sel.removeAllRanges()
  sel.addRange(after)
}

function decoratedAncestor(node: Node): HTMLElement | null {
  const hostEl = host.value
  let el = node.parentElement
  while (el && el !== hostEl) {
    const style = el.getAttribute('style') || ''
    if (
      el.classList.contains('ce-u')
      || el.classList.contains('ce-s')
      || /text-decoration[^;]*(underline|line-through)/i.test(style)
      || /^(U|S|STRIKE|DEL)$/.test(el.tagName)
    ) {
      return el
    }
    el = el.parentElement
  }
  return null
}

// text-decoration 会向子元素传播，嵌套的 pending 无法用 none 取消祖先的下划线/删除线。
// 把 pending 拆到装饰元素外面，确保关闭后新输入的文字真的是普通文本。
function splitPendingOutOfDecorations(span: HTMLElement) {
  let guard = 0
  let deco = decoratedAncestor(span)
  while (deco && guard++ < 6) {
    const parent = deco.parentNode
    if (!parent) return
    const tail = deco.cloneNode(false) as HTMLElement
    const after = document.createRange()
    after.setStartAfter(span)
    after.setEnd(deco, deco.childNodes.length)
    tail.appendChild(after.extractContents())
    parent.insertBefore(tail, deco.nextSibling)
    parent.insertBefore(span, tail)
    if (!tail.textContent && !tail.querySelector('img,hr,video,audio,iframe')) tail.remove()
    if (!deco.textContent && !deco.querySelector('img,hr,video,audio,iframe')) deco.remove()
    deco = decoratedAncestor(span)
  }
}

function ensurePendingSpan(): HTMLElement | null {
  const sel = window.getSelection()
  const current = sel?.rangeCount ? sel.getRangeAt(0) : null
  if (pendingSpan?.isConnected && current && pendingSpan.contains(current.startContainer)) return pendingSpan
  cleanupPending()
  const el = host.value
  if (!el) return null
  if (!sel) return null
  if (!sel.rangeCount || !insideHost(sel.getRangeAt(0).commonAncestorContainer)) {
    el.focus()
    const end = document.createRange()
    end.selectNodeContents(el)
    end.collapse(false)
    sel.removeAllRanges()
    sel.addRange(end)
  }
  const range = sel.rangeCount ? sel.getRangeAt(0) : null
  if (!range || !range.collapsed || !insideHost(range.commonAncestorContainer)) return null

  pending.bold = active.bold
  pending.italic = active.italic
  pending.underline = active.underline
  pending.strike = active.strike
  pending.size = active.size
  pending.color = active.color

  const span = document.createElement('span')
  span.className = 'ce-pending'
  span.dataset.cePending = '1'
  span.textContent = '\u200b'
  stylePendingSpan(span)
  range.insertNode(span)
  splitPendingOutOfDecorations(span)

  const block = span.parentElement?.closest('p,div,li,blockquote')
  if (block && !(block.textContent || '').replace(/\u200b/g, '').trim()) block.querySelector('br')?.remove()

  focusPending(span)
  pendingSpan = span
  return span
}

// 折叠光标无法叠加多个原生 typing style，用一个临时 span 保存待生效格式。
function toggleInline(key: InlineKey) {
  const sel = window.getSelection()
  const range = sel?.rangeCount ? sel.getRangeAt(0) : null
  if (range && !range.collapsed && insideHost(range.commonAncestorContainer)) {
    cleanupPending()
    const command = key === 'strike' ? 'strikeThrough' : key
    exec(command)
    return
  }
  const span = ensurePendingSpan()
  if (!span) return
  pending[key] = !pending[key]
  stylePendingSpan(span)
  active[key] = pending[key]
  updateActivePosition(span)
}

function updateActivePosition(span: HTMLElement) {
  const block = span.parentElement?.closest('h1,h2,h3,h4,p,li,blockquote,div')
  active.block = /^H[1-4]$/.test(block?.tagName || '') ? (block as HTMLElement).tagName.toLowerCase() : 'p'
  active.size = pending.size
  active.color = pending.color || ''
  let lineNode: HTMLElement | null = block instanceof HTMLElement ? block : null
  while (lineNode && host.value?.contains(lineNode) && !lineNode.style.lineHeight) lineNode = lineNode.parentElement
  active.lineHeight = lineNode?.style.lineHeight || '1.5'
  active.align = document.queryCommandState('justifyCenter') ? 'center' : document.queryCommandState('justifyRight') ? 'right' : ''
}

function resetActive() {
  active.bold = false
  active.italic = false
  active.underline = false
  active.strike = false
  active.ul = false
  active.ol = false
  active.block = 'p'
  active.size = '3'
  active.color = ''
  active.lineHeight = '1.5'
  active.align = ''
}

function updateActive() {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount || !insideHost(sel.getRangeAt(0).commonAncestorContainer)) {
    cleanupPending()
    resetActive()
    return
  }
  const range = sel.getRangeAt(0)
  const caretPending = nodeEl(range.startContainer)?.closest('[data-ce-pending]')
  if (caretPending instanceof HTMLElement) {
    pendingSpan = caretPending
    readPendingSpan(caretPending)
    updateActivePosition(caretPending)
    return
  }
  const livePending = pendingSpan?.isConnected ? pendingSpan : (host.value?.querySelector('[data-ce-pending]') as HTMLElement | null)
  if (range.collapsed && livePending && caretInPending(livePending, range)) {
    pendingSpan = livePending
    focusPending(livePending)
    readPendingSpan(livePending)
    updateActivePosition(livePending)
    return
  }
  if (pendingSpan?.isConnected) cleanupPending()
  const probe = selectionProbe(range)
  if (range.collapsed) {
    const inline = inlineState(probe)
    active.bold = inline.bold
    active.italic = inline.italic
  } else {
    active.bold = document.queryCommandState('bold')
    active.italic = document.queryCommandState('italic')
  }
  const mark = decorationState(probe)
  active.underline = mark.underline
  active.strike = mark.strike
  active.ul = document.queryCommandState('insertUnorderedList')
  active.ol = document.queryCommandState('insertOrderedList')
  const block = nodeEl(probe)?.closest('h1,h2,h3,h4,p,li,blockquote,div')
  active.block = /^H[1-4]$/.test(block?.tagName || '') ? (block as HTMLElement).tagName.toLowerCase() : 'p'
  active.size = sizeKey(explicitFontSize(probe))
  const color = explicitColor(probe)
  active.color = sameColor(color, defaultColor()) ? '' : color
  let lineNode: HTMLElement | null = block instanceof HTMLElement ? block : null
  while (lineNode && host.value?.contains(lineNode) && !lineNode.style.lineHeight) lineNode = lineNode.parentElement
  active.lineHeight = lineNode?.style.lineHeight || '1.5'
  active.align = document.queryCommandState('justifyCenter')
    ? 'center'
    : document.queryCommandState('justifyRight')
      ? 'right'
      : ''
}

function scheduleActive() {
  if (activeFrame) return
  activeFrame = requestAnimationFrame(() => {
    activeFrame = 0
    updateActive()
    if (activeTimer) window.clearTimeout(activeTimer)
    // 鼠标默认动作/浏览器选区落点可能晚于 selectionchange；再对齐一次稳定后的位置。
    activeTimer = window.setTimeout(() => {
      activeTimer = 0
      updateActive()
    }, 90)
  })
}

function previousInlineText(node: Text): Text | null {
  let prev: Node | null = node.previousSibling
  while (prev) {
    const text = edgeText(prev, true)
    if (text) return text
    prev = prev.previousSibling
  }
  let box: HTMLElement | null = node.parentElement
  while (box && box !== host.value) {
    let sibling: Node | null = box.previousSibling
    while (sibling) {
      const text = edgeText(sibling, true)
      if (text) return text
      sibling = sibling.previousSibling
    }
    if (BLOCK_TAGS.test(box.tagName)) return null
    box = box.parentElement
  }
  return null
}

function hasFormatting(node: Node | null): boolean {
  if (!node) return false
  const inline = inlineState(node)
  const mark = decorationState(node)
  return Boolean(inline.bold || inline.italic || mark.underline || mark.strike || explicitColor(node) || explicitFontSize(node))
}

/** 少数浏览器会把“格式文字末尾”的点击落成后一个文本节点的 offset 0，主动归一到前一段格式文字末尾 */
function normalizeCaretBoundary() {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return
  const range = sel.getRangeAt(0)
  if (!range.collapsed || !insideHost(range.startContainer)) return
  const start = range.startContainer
  let prev: Text | null = null
  if (start instanceof Text && range.startOffset === 0) {
    prev = previousInlineText(start)
  } else if (start instanceof Element && range.startOffset > 0) {
    prev = edgeText(start.childNodes[range.startOffset - 1], true)
  }
  if (!prev || prev === start || !hasFormatting(prev)) return
  const target = document.createRange()
  target.setStart(prev, prev.length)
  target.collapse(true)
  sel.removeAllRanges()
  sel.addRange(target)
  savedRange.value = target.cloneRange()
}

function rememberSelection() {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return
  const range = sel.getRangeAt(0)
  if (!insideHost(range.commonAncestorContainer)) return
  savedRange.value = range.cloneRange()
  scheduleActive()
}

function onHostMouseUp() {
  normalizeCaretBoundary()
  rememberSelection()
}

function restoreSelection() {
  const el = host.value
  const range = savedRange.value
  if (!el || !range || !insideHost(range.commonAncestorContainer)) return
  el.focus()
  const sel = window.getSelection()
  if (!sel) return
  sel.removeAllRanges()
  sel.addRange(range)
}

/** 表情协议码 → 行内图；保存时再还原成协议码，避免把 147 张图写进正文 */
function hydrateEmoji() {
  const el = host.value
  if (!el || !EMOJI.length) return
  const map = new Map(EMOJI.map((item) => [item.code, item]))
  const escaped = EMOJI.map((item) => item.code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(${escaped.join('|')})`, 'g')
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (!node.nodeValue) continue
    const matched = re.test(node.nodeValue)
    re.lastIndex = 0
    if (!matched) continue
    const parent = node.parentElement
    if (!parent || parent.closest('.ce-emoji,script,style')) continue
    nodes.push(node)
  }
  for (const node of nodes) {
    const frag = document.createDocumentFragment()
    let last = 0
    const text = node.nodeValue || ''
    text.replace(re, (whole, _code: string, offset: number) => {
      if (offset > last) frag.appendChild(document.createTextNode(text.slice(last, offset)))
      const item = map.get(whole)
      if (item) {
        const img = document.createElement('img')
        img.src = item.icon
        img.alt = item.text
        img.className = 'ce-emoji'
        img.dataset.code = item.code
        frag.appendChild(img)
      } else {
        frag.appendChild(document.createTextNode(whole))
      }
      last = offset + whole.length
      return whole
    })
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)))
    node.replaceWith(frag)
  }
}

function mountSource() {
  const el = host.value
  if (!el) return
  el.innerHTML = props.initial || ''
  try { hydrateVisibility() } catch (error) { console.error('[visibility hydrate]', error) }
  normalizeMarks(el)
  hydrateEmoji()
  void hydrateMentions()
}

const VISIBILITY_META: Record<VisibilityKind, { label: string; hint: string }> = {
  hide: { label: '回复可见', hint: '读者评论后解锁' },
  vip: { label: '会员可见', hint: '仅会员可读' }
}

function createVisibilityFigure(kind: VisibilityKind, body?: DocumentFragment): HTMLElement {
  const meta = VISIBILITY_META[kind]
  const figure = document.createElement('figure')
  figure.className = `ce-visibility ce-visibility--${kind}`
  figure.dataset.ceVisibility = kind
  figure.contentEditable = 'false'

  const bar = document.createElement('figcaption')
  bar.className = 'ce-visibility__bar'
  bar.contentEditable = 'false'

  const badge = document.createElement('span')
  badge.className = 'ce-visibility__badge'
  badge.textContent = meta.label
  const hint = document.createElement('span')
  hint.className = 'ce-visibility__hint'
  hint.textContent = meta.hint
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'ce-visibility__remove'
  remove.dataset.ceRemoveVisibility = '1'
  remove.textContent = '移除'
  remove.contentEditable = 'false'
  bar.append(badge, hint, remove)

  const content = document.createElement('div')
  content.className = 'ce-visibility__body'
  content.contentEditable = 'true'
  if (body) content.appendChild(body)

  figure.append(bar, content)
  return figure
}

/** 把正文里历史遗留的 [hide]/[vip] 短码换成可编辑的预览块；保存时 serialize() 再还原。 */
function hydrateVisibility() {
  const root = host.value
  if (!root) return
  if (root.querySelector('.ce-visibility')) return
  let guard = 0
  while (guard++ < 60) {
    const nodes: Text[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = (node as Text).parentElement
        if (!node.nodeValue) return NodeFilter.FILTER_REJECT
        if (parent?.closest('.ce-visibility')) return NodeFilter.FILTER_REJECT
        return NodeFilter.FILTER_ACCEPT
      }
    })
    while (walker.nextNode()) nodes.push(walker.currentNode as Text)
    let full = ''
    for (const node of nodes) full += node.nodeValue || ''

    const match = /\[(hide|vip)\]([\s\S]*?)\[\/\1\]/i.exec(full)
    if (!match) return
    const kind = (match[1].toLowerCase() === 'vip' ? 'vip' : 'hide') as VisibilityKind
    const close = `[/${kind}]`
    const locate = (offset: number): { node: Text; index: number } | null => {
      let acc = 0
      for (const node of nodes) {
        const len = node.nodeValue?.length || 0
        if (offset <= acc + len) return { node, index: Math.max(0, offset - acc) }
        acc += len
      }
      const last = nodes[nodes.length - 1]
      return last ? { node: last, index: last.nodeValue?.length || 0 } : null
    }
    const start = locate(match.index)
    const end = locate(match.index + match[0].length - close.length)
    if (!start || !end) return

    const startEl = start.node.parentElement
    const endEl = end.node.parentElement
    const selector = 'p,div,li,blockquote'
    const startBlock = startEl?.closest(selector) as HTMLElement | null
    const endBlock = endEl?.closest(selector) as HTMLElement | null
    const normalized = (value: string) => value.replace(/\s+/g, '')
    const onlyBlock =
      Boolean(startBlock) &&
      startBlock === endBlock &&
      !startBlock?.closest('.ce-visibility') &&
      normalized(startBlock?.textContent || '') === normalized(match[0])

    const bodyRange = document.createRange()
    bodyRange.setStart(start.node, Math.min(start.node.length, start.index + `[${kind}]`.length))
    bodyRange.setEnd(end.node, Math.min(end.node.length, end.index))
    const body = bodyRange.cloneContents()
    while (body.firstChild?.nodeName === 'BR') body.removeChild(body.firstChild)
    while (body.lastChild?.nodeName === 'BR') body.removeChild(body.lastChild)

    const figure = createVisibilityFigure(kind, body)
    if (onlyBlock && startBlock) {
      startBlock.replaceWith(figure)
    } else {
      const after = locate(match.index + match[0].length)
      if (!after) return
      const fullRange = document.createRange()
      fullRange.setStart(start.node, Math.min(start.node.length, start.index))
      fullRange.setEnd(after.node, Math.min(after.node.length, after.index))
      fullRange.deleteContents()
      fullRange.insertNode(figure)
    }
  }
}

function insertVisibility(kind: VisibilityKind, text: string) {
  const figure = createVisibilityFigure(kind)
  const body = figure.querySelector('.ce-visibility__body')
  if (body) body.innerHTML = blockHtml(text)
  insertHtml(figure.outerHTML)
}

/** 把正文里的 @[uid] 换成可读 chip；发出去仍是 @[uid] */
async function hydrateMentions() {
  const el = host.value
  if (!el) return
  const uids = collectMentionUids([el.textContent || ''])
  if (!uids.length) return
  await badges.ensure(uids)
  const labels = new Map(uids.map((uid) => [uid, badges.displayName(uid)]))
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.nodeValue && node.nodeValue.includes('@[')) nodes.push(node)
  }
  for (const node of nodes) {
    const frag = document.createDocumentFragment()
    let last = 0
    const text = node.nodeValue || ''
    text.replace(MENTION_RE, (whole, token: string, offset: number) => {
      if (offset > last) frag.appendChild(document.createTextNode(text.slice(last, offset)))
      const uid = Number(token)
      const chip = document.createElement('span')
      chip.className = 'ce-mention'
      chip.contentEditable = 'false'
      chip.dataset.uid = String(uid)
      chip.textContent = `@${labels.get(uid) || `用户${uid}`}`
      frag.appendChild(chip)
      last = offset + whole.length
      return whole
    })
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)))
    node.replaceWith(frag)
  }
}

function serialize(): string {
  const el = host.value
  if (!el) return ''
  const clone = el.cloneNode(true) as HTMLElement
  denormalizeMarks(clone)
  clone.querySelectorAll<HTMLElement>('.ce-visibility[data-ce-visibility]').forEach((block) => {
    const kind = block.dataset.ceVisibility === 'vip' ? 'vip' : 'hide'
    const body = block.querySelector('.ce-visibility__body')
    const wrapper = document.createElement('div')
    wrapper.appendChild(document.createTextNode(`[${kind}]`))
    wrapper.appendChild(document.createElement('br'))
    if (body) {
      for (const child of Array.from(body.childNodes)) wrapper.appendChild(child.cloneNode(true))
    }
    wrapper.appendChild(document.createElement('br'))
    wrapper.appendChild(document.createTextNode(`[/${kind}]`))
    block.replaceWith(wrapper)
  })
  clone.querySelectorAll('img.ce-emoji').forEach((img) => {
    const node = img as HTMLImageElement
    node.replaceWith(document.createTextNode(node.dataset.code || ''))
  })
  clone.querySelectorAll('span.ce-mention[data-uid]').forEach((node) => {
    const chip = node as HTMLElement
    chip.replaceWith(document.createTextNode(`@[${chip.dataset.uid || '0'}]`))
  })
  clone.querySelectorAll<HTMLElement>('.ce-pending, [data-ce-pending]').forEach((span) => {
    const text = (span.textContent || '').replace(/\u200b/g, '')
    const hasElement = Array.from(span.children).some((child) => child.tagName !== 'BR')
    if (!text.length && !hasElement) {
      span.remove()
      return
    }
    span.classList.remove('ce-pending')
    delete span.dataset.cePending
    const localWalker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT)
    while (localWalker.nextNode()) {
      const node = localWalker.currentNode
      if (!node.nodeValue?.includes('\u200b')) continue
      node.nodeValue = node.nodeValue.replace(/\u200b/g, '')
      if (!node.nodeValue) node.parentNode?.removeChild(node)
    }
  })
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode
    if (text.nodeValue?.includes('\u200b')) text.nodeValue = text.nodeValue.replace(/\u200b/g, '')
  }
  clone.querySelectorAll('[class=""]').forEach((node) => node.removeAttribute('class'))
  clone.querySelectorAll('[contenteditable]').forEach((node) => node.removeAttribute('contenteditable'))
  clone.querySelectorAll('.ce-placeholder').forEach((node) => node.remove())
  return trimEmptyParagraphs(clone.innerHTML)
}

function onInput() {
  const span = host.value?.querySelector('[data-ce-pending]') as HTMLElement | null
  if (span && hasPendingPayload(span)) {
    span.classList.remove('ce-pending')
    delete span.dataset.cePending
    pendingSpan = null
    resetPending()
  }
  sync()
}

function sync() {
  emit('update', serialize())
  updateActive()
}

function exec(command: string, value?: string) {
  restoreSelection()
  if (host.value) denormalizeMarks(host.value)
  document.execCommand('styleWithCSS', false, 'true')
  document.execCommand(command, false, value)
  if (host.value) normalizeMarks(host.value)
  sync()
  rememberSelection()
}

function clearFormat() {
  cleanupPending()
  restoreSelection()
  if (host.value) denormalizeMarks(host.value)
  document.execCommand('removeFormat')
  if (host.value) normalizeMarks(host.value)
  const sel = window.getSelection()
  const block = sel && sel.rangeCount
    ? nodeEl(sel.getRangeAt(0).startContainer)?.closest('h1,h2,h3,h4,blockquote')
    : null
  if (block && /^H[1-4]$/.test(block.tagName)) document.execCommand('formatBlock', false, 'p')
  let styleNode = nodeEl(sel?.getRangeAt(0).startContainer || null)?.closest('h1,h2,h3,h4,p,li,blockquote,div')
  while (styleNode && styleNode !== host.value) {
    if (styleNode instanceof HTMLElement) {
      styleNode.style.lineHeight = ''
      styleNode.style.textAlign = ''
    }
    styleNode = styleNode.parentElement?.closest('h1,h2,h3,h4,p,li,blockquote,div') || null
  }
  sync()
  rememberSelection()
}

function applyBlock(tag: string) {
  exec('formatBlock', `<${tag}>`)
}

type TextStylePatch = { size?: string; color?: string }

type TextSegment = { node: Text; start: number; end: number }

function selectedTextSegments(range: Range): TextSegment[] {
  const el = host.value
  if (!el) return []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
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

/** 选中文字按字符包一层样式，避免原生 fontSize/foreColor 改整行或留下旧字号 */
function applySelectionStyle(patch: TextStylePatch): boolean {
  restoreSelection()
  const sel = window.getSelection()
  if (!sel?.rangeCount) return false
  const range = sel.getRangeAt(0)
  if (range.collapsed || !insideHost(range.commonAncestorContainer)) return false
  cleanupPending()
  const live = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : range
  const segments = selectedTextSegments(live)
  if (!segments.length) return false
  const wrapped: HTMLElement[] = []
  for (const segment of segments) {
    const span = document.createElement('span')
    if (patch.size !== undefined) {
      span.style.fontSize = patch.size === '3' ? defaultFontSize() : (SIZE_CSS[patch.size] || defaultFontSize())
    }
    if (patch.color !== undefined) span.style.color = patch.color || defaultColor()
    const piece = document.createRange()
    piece.setStart(segment.node, segment.start)
    piece.setEnd(segment.node, segment.end)
    piece.surroundContents(span)
    wrapped.push(span)
  }
  // surroundContents 会把选区丢到边界；重新选中刚包好的内容，继续输入才会替换原选区。
  if (wrapped.length) {
    const after = document.createRange()
    after.setStartBefore(wrapped[0])
    after.setEndAfter(wrapped[wrapped.length - 1])
    sel.removeAllRanges()
    sel.addRange(after)
    savedRange.value = after.cloneRange()
  }
  sync()
  updateActive()
  return true
}

function applyPendingStyle(patch: TextStylePatch) {
  const span = ensurePendingSpan()
  if (!span) return
  if (patch.size !== undefined) pending.size = patch.size
  if (patch.color !== undefined) pending.color = patch.color
  stylePendingSpan(span)
  active.size = pending.size
  active.color = sameColor(pending.color, defaultColor()) ? '' : pending.color
  updateActivePosition(span)
  sync()
}

function applySize(value: string) {
  if (applySelectionStyle({ size: value })) return
  applyPendingStyle({ size: value })
}

function applyColor(color: string, background = false) {
  if (background) {
    exec('hiliteColor', color)
    return
  }
  if (applySelectionStyle({ color })) return
  applyPendingStyle({ color })
}

function colorActive(color: string): boolean {
  return Boolean(active.color && sameColor(active.color, color))
}

/** 行高只作用于当前块；跨块选区取起点所在块，和 App 的块级行高一致 */
function applyLineHeight(value: string) {
  restoreSelection()
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount || !host.value) return
  const block = nodeEl(sel.getRangeAt(0).startContainer)?.closest('p,h1,h2,h3,h4,div,li,blockquote')
  if (block && host.value.contains(block)) (block as HTMLElement).style.lineHeight = value
  sync()
}

/** 协议块/媒体都是块级内容：插到当前段落之后，避免 execCommand 在行内标签里把顺序插反 */
function insertHtml(html: string) {
  restoreSelection()
  const sel = window.getSelection()
  let block = nodeEl(sel?.anchorNode || null)?.closest('p,div,h1,h2,h3,h4,li,blockquote,pre')
  if (block?.tagName === 'LI') block = block.closest('ul,ol') || block
  const holder = document.createElement('div')
  holder.innerHTML = html
  const nodes = Array.from(holder.childNodes)
  if (!nodes.length) return
  let last: Node = block && host.value?.contains(block) ? block : (host.value as HTMLElement)
  if (last === host.value) {
    for (const node of nodes) {
      last.appendChild(node)
      last = node
    }
  } else {
    for (const node of nodes) {
      ;(last as ChildNode).after(node)
      last = node
    }
  }
  const tail = document.createElement('p')
  tail.appendChild(document.createElement('br'))
  ;(last as ChildNode).after(tail)
  const range = document.createRange()
  range.selectNodeContents(tail)
  range.collapse(false)
  sel?.removeAllRanges()
  sel?.addRange(range)
  sync()
  rememberSelection()
}

function insertText(text: string) {
  restoreSelection()
  document.execCommand('insertText', false, text)
  sync()
  rememberSelection()
}

function openPanel(next: Panel) {
  rememberSelection()
  const sel = window.getSelection()
  const picked = sel && sel.rangeCount ? String(sel.getRangeAt(0).toString() || '').trim() : ''
  if (next === 'link' && picked) form.linkText = picked
  panel.value = next
}

function closePanel() {
  panel.value = 'none'
}

function addImageTag(url: string) {
  insertHtml(`<p><img src="${escapeAttr(url)}" alt="" /></p>`)
}

async function uploadImages(files: File[]) {
  if (!files.length || uploading.value) return
  const room = props.maxImages - countEditorImages(serialize())
  if (room <= 0) {
    setNote(`最多 ${props.maxImages} 张图`)
    return
  }
  uploading.value = true
  setNote('')
  try {
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith('image/')) {
        setNote('只收图片')
        continue
      }
      const out = await media.upload(file, 'post', { errorText: '文件没传上去，换个小一点的试试' })
      if (out.error) {
        setNote(out.error)
        continue
      }
      addImageTag(out.url)
    }
    if (files.length > room) setNote(`最多 ${props.maxImages} 张图`)
  } finally {
    uploading.value = false
  }
}

function onImages(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  void uploadImages(files)
}

async function onVideoFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  if (countEditorVideos(serialize()) >= 1) {
    setNote('一帖只能放一条视频')
    return
  }
  uploading.value = true
  setNote('视频上传中…')
  try {
    const out = await media.upload(file, 'post_video', { waitVideo: true, onProgress: setNote })
    if (out.error) {
      setNote(out.error)
      return
    }
    form.videoUrl = out.url
    form.videoPoster = out.poster
    setNote(out.poster ? '' : '视频传好了，请再上传封面或填写封面链接')
  } finally {
    uploading.value = false
  }
}

async function onVideoPoster(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = true
  setNote('封面上传中…')
  try {
    const out = await media.upload(file, 'post_video')
    if (out.error) {
      setNote(out.error)
      return
    }
    form.videoPoster = out.url
    setNote('')
  } finally {
    uploading.value = false
  }
}

async function onMusicFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = true
  setNote('音乐上传中…')
  try {
    const out = await media.upload(file, 'post_music')
    if (out.error) {
      setNote(out.error)
      return
    }
    form.musicUrl = out.url
    if (!form.musicName) form.musicName = file.name.replace(/\.[^.]+$/, '')
    setNote('音乐传好了，补充封面和作者后点「插入音乐」')
  } finally {
    uploading.value = false
  }
}

async function onMusicPoster(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = true
  setNote('封面上传中…')
  try {
    const out = await media.upload(file, 'post_music')
    if (out.error) {
      setNote(out.error)
      return
    }
    form.musicPoster = out.url
    setNote('')
  } finally {
    uploading.value = false
  }
}

async function onFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = true
  setNote('附件上传中…')
  try {
    const out = await media.upload(file, 'post_attachment')
    if (out.error) {
      setNote(out.error)
      return
    }
    form.fileUrl = out.url
    if (!form.fileName) form.fileName = file.name
    setNote('附件传好了，补充提取码后点「插入附件」')
  } finally {
    uploading.value = false
  }
}

function insertVideo() {
  const src = form.videoUrl.trim()
  const poster = form.videoPoster.trim()
  if (!/^(https?:)?\/\//i.test(src)) {
    setNote('视频要填 http(s) 链接')
    return
  }
  if (!poster) {
    setNote('视频需要一张封面，请上传或填写封面链接')
    return
  }
  if (!/^(https?:)?\/\//i.test(poster)) {
    setNote('封面要填 http(s) 链接')
    return
  }
  if (countEditorVideos(serialize()) >= 1) {
    setNote('一帖只能放一条视频')
    return
  }
  insertHtml(
    `<p><img src="${escapeAttr(poster)}" alt="src=${escapeAttr(src)}|poster=${escapeAttr(poster)}|type=video" /></p>`
  )
  form.videoUrl = ''
  form.videoPoster = ''
  closePanel()
}

function insertMusic() {
  const url = form.musicUrl.trim()
  if (!/^(https?:)?\/\//i.test(url)) {
    setNote('音乐链接要填 http(s) 地址')
    return
  }
  const body = `[music]\n封面：${form.musicPoster.trim()}\n音乐链接：${url}\n名称：${form.musicName.trim() || '音频'}\n作者：${form.musicAuthor.trim()}\n[/music]`
  insertHtml(blockHtml(body))
  form.musicUrl = ''
  form.musicPoster = ''
  form.musicName = ''
  form.musicAuthor = ''
  closePanel()
}

function insertFile() {
  const url = form.fileUrl.trim()
  if (!/^(https?:)?\/\//i.test(url)) {
    setNote('附件链接要填 http(s) 地址')
    return
  }
  const body = `[file]\n名称：${form.fileName.trim() || '附件'}\n附件链接：${url}\n提取码：${form.fileCode.trim() || '无'}\n[/file]`
  insertHtml(blockHtml(body))
  form.fileName = ''
  form.fileUrl = ''
  form.fileCode = ''
  closePanel()
}

function insertLink() {
  const url = form.linkUrl.trim()
  if (!/^(https?:)?\/\//i.test(url) && !/^\//.test(url)) {
    setNote('链接要填 http(s) 地址或站内路径')
    return
  }
  const text = form.linkText.trim() || url
  insertHtml(blockHtml(`[link]\n文本：${text}\n链接：${url}\n[/link]`))
  form.linkText = ''
  form.linkUrl = ''
  closePanel()
}

function insertHide() {
  const text = form.hideText.trim()
  if (!text) {
    setNote('回复可见内容不可为空')
    return
  }
  insertVisibility('hide', text)
  form.hideText = ''
  closePanel()
}

function insertVip() {
  const text = form.vipText.trim()
  if (!text) {
    setNote('会员可见内容不可为空')
    return
  }
  insertVisibility('vip', text)
  form.vipText = ''
  closePanel()
}

function insertExternalImages() {
  const urls = form.imageText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const valid = urls.filter((url) => /^(https?:)?\/\//i.test(url))
  if (!valid.length) {
    setNote('每行填一个 http(s) 图片链接')
    return
  }
  const room = props.maxImages - countEditorImages(serialize())
  if (room <= 0) {
    setNote(`最多 ${props.maxImages} 张图`)
    return
  }
  for (const url of valid.slice(0, room)) addImageTag(url)
  form.imageText = ''
  closePanel()
}

function insertEmoji(item: { code: string; icon: string; text: string }) {
  restoreSelection()
  document.execCommand(
    'insertHTML',
    false,
    `<img src="${escapeAttr(item.icon)}" alt="${escapeAttr(item.text)}" class="ce-emoji" data-code="${escapeAttr(item.code)}">&nbsp;`
  )
  sync()
  rememberSelection()
}

function onMention(users: MentionUser[]) {
  restoreSelection()
  const html = users
    .map((user) => {
      const label = user.name || `用户${user.uid}`
      return `<span class="ce-mention" contenteditable="false" data-uid="${user.uid}">@${escapeAttr(label)}</span>`
    })
    .join('&nbsp;')
  document.execCommand('insertHTML', false, html + '&nbsp;')
  sync()
  rememberSelection()
  panel.value = 'none'
}

function insertDivider() {
  insertHtml('<hr>')
}

function insertChecklist() {
  insertHtml('<p>☐&nbsp;</p>')
}

function onPaste(ev: ClipboardEvent) {
  ev.preventDefault()
  const text = ev.clipboardData?.getData('text/plain') || ''
  if (!text) return
  insertText(text)
}

function onDrop(ev: DragEvent) {
  const files = Array.from(ev.dataTransfer?.files || []).filter((file) => file.type.startsWith('image/'))
  if (!files.length) return
  ev.preventDefault()
  void uploadImages(files)
}

function onKeydown(ev: KeyboardEvent) {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') {
    ev.preventDefault()
    toggleInline('bold')
  }
}

function onHostClick(ev: MouseEvent) {
  const button = (ev.target as HTMLElement).closest('[data-ce-remove-visibility]')
  if (!button) return
  ev.preventDefault()
  ev.stopPropagation()
  button.closest('.ce-visibility')?.remove()
  sync()
}

onMounted(() => {
  mountSource()
  document.addEventListener('selectionchange', scheduleActive)
})

onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', scheduleActive)
  if (activeFrame) cancelAnimationFrame(activeFrame)
  if (activeTimer) window.clearTimeout(activeTimer)
})

watch(
  () => props.initial,
  (next) => {
    if (next === serialize()) return
    source.value = next || ''
    void nextTick(() => {
      const el = host.value
      if (!el) return
      el.innerHTML = next || ''
      try { hydrateVisibility() } catch (error) { console.error('[visibility hydrate]', error) }
      normalizeMarks(el)
      hydrateEmoji()
      void hydrateMentions()
      sync()
    })
  }
)

defineExpose({ serialize, focus: () => host.value?.focus() })
</script>

<template>
  <div class="ce">
    <div class="ce__tools" role="toolbar" aria-label="正文格式">
      <div class="ce__tgroup">
        <button type="button" class="ce__t" :class="{ 'is-on': active.bold }" title="加粗" aria-label="加粗" @mousedown.prevent="rememberSelection" @click="toggleInline('bold')"><AppIcon name="bold" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.italic }" title="斜体" aria-label="斜体" @mousedown.prevent="rememberSelection" @click="toggleInline('italic')"><AppIcon name="italic" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.underline }" title="下划线" aria-label="下划线" @mousedown.prevent="rememberSelection" @click="toggleInline('underline')"><AppIcon name="underline" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.strike }" title="删除线" aria-label="删除线" @mousedown.prevent="rememberSelection" @click="toggleInline('strike')"><AppIcon name="strike" :size="16" /></button>
      </div>

      <span class="ce__sep" aria-hidden="true" />

      <div class="ce__tgroup">
        <span class="ce__selectwrap">
          <AppIcon name="heading" :size="14" class="ce__selecticon" />
          <select class="ce__select ce__select--icon" aria-label="标题级别" :value="active.block" @mousedown="rememberSelection" @change="applyBlock(($event.target as HTMLSelectElement).value)">
            <option value="p">正文</option>
            <option value="h1">标题 1</option>
            <option value="h2">标题 2</option>
            <option value="h3">标题 3</option>
            <option value="h4">标题 4</option>
          </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
        </span>
        <span class="ce__selectwrap">
          <AppIcon name="text-size" :size="14" class="ce__selecticon" />
          <select class="ce__select ce__select--icon" aria-label="字号" :value="active.size" @mousedown="rememberSelection" @change="applySize(($event.target as HTMLSelectElement).value)">
            <option value="3">默认字号</option>
            <option value="2">12px</option>
            <option value="4">18px</option>
            <option value="5">24px</option>
          </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
        </span>
      </div>

      <span class="ce__sep" aria-hidden="true" />

      <div class="ce__tgroup">
        <button type="button" class="ce__t" title="文字颜色" aria-label="文字颜色" @mousedown.prevent="rememberSelection" @click="openPanel('color')"><AppIcon name="palette" :size="16" /></button>
        <button type="button" class="ce__t" title="左对齐" aria-label="左对齐" @mousedown.prevent="rememberSelection" @click="exec('justifyLeft')"><AppIcon name="align-left" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.align === 'center' }" title="居中" aria-label="居中" @mousedown.prevent="rememberSelection" @click="exec('justifyCenter')"><AppIcon name="align-center" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.align === 'right' }" title="右对齐" aria-label="右对齐" @mousedown.prevent="rememberSelection" @click="exec('justifyRight')"><AppIcon name="align-right" :size="16" /></button>
      </div>

      <span class="ce__sep" aria-hidden="true" />

      <div class="ce__tgroup">
        <button type="button" class="ce__t" :class="{ 'is-on': active.ul }" title="无序列表" aria-label="无序列表" @mousedown.prevent="rememberSelection" @click="exec('insertUnorderedList')"><AppIcon name="list" :size="16" /></button>
        <button type="button" class="ce__t" :class="{ 'is-on': active.ol }" title="有序列表" aria-label="有序列表" @mousedown.prevent="rememberSelection" @click="exec('insertOrderedList')"><AppIcon name="list-ordered" :size="16" /></button>
        <button type="button" class="ce__t" title="减少缩进" aria-label="减少缩进" @mousedown.prevent="rememberSelection" @click="exec('outdent')"><AppIcon name="outdent" :size="16" /></button>
        <button type="button" class="ce__t" title="增加缩进" aria-label="增加缩进" @mousedown.prevent="rememberSelection" @click="exec('indent')"><AppIcon name="indent" :size="16" /></button>
        <span class="ce__selectwrap">
          <AppIcon name="line-height" :size="14" class="ce__selecticon" />
          <select class="ce__select ce__select--icon" aria-label="行高" :value="active.lineHeight" @mousedown="rememberSelection" @change="applyLineHeight(($event.target as HTMLSelectElement).value)">
            <option value="1.5">行高 1.5</option>
            <option value="1.8">行高 1.8</option>
            <option value="2">行高 2</option>
          </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
        </span>
        <button type="button" class="ce__t ce__t--label" title="检查清单" aria-label="检查清单" @mousedown.prevent="rememberSelection" @click="insertChecklist"><AppIcon name="check-square" :size="15" /><span>清单</span></button>
      </div>

      <span class="ce__sep" aria-hidden="true" />

      <div class="ce__tgroup">
        <button type="button" class="ce__t" title="撤销" aria-label="撤销" @mousedown.prevent="rememberSelection" @click="exec('undo')"><AppIcon name="undo" :size="16" /></button>
        <button type="button" class="ce__t" title="重做" aria-label="重做" @mousedown.prevent="rememberSelection" @click="exec('redo')"><AppIcon name="redo" :size="16" /></button>
        <button type="button" class="ce__t" title="清除格式" aria-label="清除格式" @mousedown.prevent="rememberSelection" @click="clearFormat"><AppIcon name="eraser" :size="16" /></button>
      </div>

      <div class="ce__tgroup ce__tgroup--insert">
        <span class="ce__grouplabel">插入</span>
        <button type="button" class="ce__t ce__t--label" title="插入图片" aria-label="插入图片" @mousedown.prevent="rememberSelection" @click="openPanel('image')"><AppIcon name="image" :size="15" /><span>图片</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入视频" aria-label="插入视频" @mousedown.prevent="rememberSelection" @click="openPanel('video')"><AppIcon name="video" :size="15" /><span>视频</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入音乐" aria-label="插入音乐" @mousedown.prevent="rememberSelection" @click="openPanel('music')"><AppIcon name="music" :size="15" /><span>音乐</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入附件" aria-label="插入附件" @mousedown.prevent="rememberSelection" @click="openPanel('file')"><AppIcon name="file" :size="15" /><span>附件</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入链接" aria-label="插入链接" @mousedown.prevent="rememberSelection" @click="openPanel('link')"><AppIcon name="link" :size="15" /><span>链接</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入分割线" aria-label="插入分割线" @mousedown.prevent="rememberSelection" @click="insertDivider"><AppIcon name="divider" :size="15" /><span>分割线</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入回复可见内容" aria-label="插入回复可见内容" @mousedown.prevent="rememberSelection" @click="openPanel('hide')"><AppIcon name="eye" :size="15" /><span>回复可见</span></button>
        <button type="button" class="ce__t ce__t--label" title="插入会员可见内容" aria-label="插入会员可见内容" @mousedown.prevent="rememberSelection" @click="openPanel('vip')"><AppIcon name="crown" :size="15" /><span>会员可见</span></button>
        <button type="button" class="ce__t" title="提及用户" aria-label="提及用户" @mousedown.prevent="rememberSelection" @click="openPanel('mention')"><span class="ce__glyph">@</span></button>
        <button type="button" class="ce__t" title="表情" aria-label="表情" @mousedown.prevent="rememberSelection" @click="openPanel('emoji')"><AppIcon name="smile" :size="16" /></button>
      </div>
    </div>

    <div class="ce__stage" :class="{ 'is-uploading': uploading }" @dragover.prevent @drop="onDrop">
      <div
        ref="host"
        class="ce__body"
        contenteditable="true"
        role="textbox"
        aria-multiline="true"
        :data-placeholder="placeholder"
        v-html="source"
        @input="onInput"
        @keydown="onKeydown"
        @keyup="rememberSelection"
        @mouseup="onHostMouseUp"
        @pointerup="onHostMouseUp"
        @focus="rememberSelection"
        @blur="rememberSelection"
        @click="onHostClick"
        @paste="onPaste"
      />
      <p v-if="uploading" class="ce__uploading">上传中…</p>
    </div>

    <p v-if="note" class="ce__note">{{ note }}</p>

    <div v-if="panel !== 'none'" class="ce__panel">
      <div class="ce__panelhead">
        <strong>{{ panel === 'image' ? '图片' : panel === 'video' ? '视频' : panel === 'music' ? '音乐' : panel === 'file' ? '附件' : panel === 'link' ? '链接' : panel === 'hide' ? '回复可见' : panel === 'vip' ? '会员可见' : panel === 'color' ? '文字颜色' : panel === 'emoji' ? '表情' : '选择要提及的人' }}</strong>
        <button type="button" class="ce__close" @click="closePanel">关闭</button>
      </div>

      <template v-if="panel === 'image'">
        <div class="ce__row">
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="imageInput?.click()">
            {{ uploading ? '上传中…' : '上传图片' }}
          </button>
          <span class="ce__hint">也可在下方粘贴外链，一行一个</span>
        </div>
        <textarea v-model="form.imageText" class="ce__area" rows="3" placeholder="https://example.com/a.jpg" />
        <button type="button" class="pill pill--fill" @click="insertExternalImages">插入外链图片</button>
        <input ref="imageInput" type="file" accept="image/*" multiple hidden @change="onImages" />
      </template>

      <template v-else-if="panel === 'video'">
        <div class="ce__row">
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="videoInput?.click()">
            {{ uploading ? '上传中…' : '上传视频' }}
          </button>
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="videoPosterInput?.click()">
            上传封面
          </button>
          <span class="ce__hint">视频 10MB 内；上传后自动填链接和封面</span>
        </div>
        <label class="ce__field"><span>视频链接</span><input v-model="form.videoUrl" type="url" placeholder="https://…/video.mp4" /></label>
        <label class="ce__field"><span>封面</span><input v-model="form.videoPoster" type="url" placeholder="https://…/poster.jpg" /></label>
        <button type="button" class="pill pill--fill" @click="insertVideo">插入视频</button>
        <input ref="videoInput" type="file" accept="video/*" hidden @change="onVideoFile" />
        <input ref="videoPosterInput" type="file" accept="image/*" hidden @change="onVideoPoster" />
      </template>

      <template v-else-if="panel === 'music'">
        <div class="ce__row">
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="musicInput?.click()">
            {{ uploading ? '上传中…' : '上传音乐' }}
          </button>
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="musicPosterInput?.click()">
            上传封面
          </button>
          <span class="ce__hint">也可以直接填外链</span>
        </div>
        <label class="ce__field"><span>音频链接</span><input v-model="form.musicUrl" type="url" placeholder="https://…/audio.mp3" /></label>
        <label class="ce__field"><span>封面</span><input v-model="form.musicPoster" type="url" placeholder="https://…/cover.jpg" /></label>
        <label class="ce__field"><span>名称</span><input v-model="form.musicName" maxlength="60" placeholder="歌曲名" /></label>
        <label class="ce__field"><span>作者</span><input v-model="form.musicAuthor" maxlength="60" placeholder="歌手 / 作者" /></label>
        <button type="button" class="pill pill--fill" @click="insertMusic">插入音乐</button>
        <input ref="musicInput" type="file" accept="audio/*" hidden @change="onMusicFile" />
        <input ref="musicPosterInput" type="file" accept="image/*" hidden @change="onMusicPoster" />
      </template>

      <template v-else-if="panel === 'file'">
        <div class="ce__row">
          <button type="button" class="pill pill--quiet" :disabled="uploading" @click="fileInput?.click()">
            {{ uploading ? '上传中…' : '上传附件' }}
          </button>
          <span class="ce__hint">10MB 内，也可以直接填外链</span>
        </div>
        <label class="ce__field"><span>名称</span><input v-model="form.fileName" maxlength="60" placeholder="附件名称" /></label>
        <label class="ce__field"><span>附件链接</span><input v-model="form.fileUrl" type="url" placeholder="https://…/file.zip" /></label>
        <label class="ce__field"><span>提取码</span><input v-model="form.fileCode" maxlength="20" placeholder="没有就留空" /></label>
        <button type="button" class="pill pill--fill" @click="insertFile">插入附件</button>
        <input ref="fileInput" type="file" hidden @change="onFile" />
      </template>

      <template v-else-if="panel === 'link'">
        <label class="ce__field"><span>文本</span><input v-model="form.linkText" maxlength="80" placeholder="显示的文字" /></label>
        <label class="ce__field"><span>链接</span><input v-model="form.linkUrl" type="url" placeholder="https://…" /></label>
        <button type="button" class="pill pill--fill" @click="insertLink">插入链接</button>
      </template>

      <template v-else-if="panel === 'hide'">
        <p class="ce__hint">评论后可见；插入后仍可继续编辑其中的文字。</p>
        <textarea v-model="form.hideText" class="ce__area" rows="4" placeholder="想让评论后再看的内容" />
        <button type="button" class="pill pill--fill" @click="insertHide">插入回复可见内容</button>
      </template>

      <template v-else-if="panel === 'vip'">
        <p class="ce__hint">仅会员可见；插入后仍可继续编辑其中的文字。</p>
        <textarea v-model="form.vipText" class="ce__area" rows="4" placeholder="只想给会员看的内容" />
        <button type="button" class="pill pill--fill" @click="insertVip">插入会员可见内容</button>
      </template>

      <template v-else-if="panel === 'color'">
        <div class="ce__colors">
          <button type="button" class="ce__color ce__color--auto" :class="{ 'is-on': !active.color }" title="默认颜色" aria-label="默认颜色" @mousedown.prevent="rememberSelection" @click="applyColor('')" />
          <button v-for="color in ['#1a1a1a', '#1565c0', '#c62828', '#2e7d32', '#ef6c00', '#6a1b9a']" :key="color" type="button" class="ce__color" :class="{ 'is-on': colorActive(color) }" :style="{ background: color }" :aria-label="`文字颜色 ${color}`" @mousedown.prevent="rememberSelection" @click="applyColor(color)" />
        </div>
        <div class="ce__colors">
          <button v-for="color in ['#fff59d', '#b3e5fc', '#ffcdd2', '#c8e6c9', '#ffe0b2', '#e1bee7']" :key="color" type="button" class="ce__color" :style="{ background: color }" :aria-label="`背景颜色 ${color}`" @mousedown.prevent="rememberSelection" @click="applyColor(color, true)" />
        </div>
        <p class="ce__hint">第一个是默认颜色；上排改文字颜色，下排加背景色，均作用于当前选区。</p>
      </template>

      <template v-else-if="panel === 'emoji'">
        <div class="ce__tabs">
          <button v-for="group in OWO_GROUPS" :key="group.key" type="button" class="ce__tab" :class="{ 'is-on': emojiGroup === group.key }" @mousedown.prevent="rememberSelection" @click="emojiGroup = group.key">{{ group.label }}</button>
        </div>
        <div class="ce__emojis">
          <button v-for="item in emojiList" :key="item.code" type="button" class="ce__emoji" :title="item.text" @mousedown.prevent="rememberSelection" @click="insertEmoji(item)">
            <img :src="item.icon" :alt="item.text" loading="lazy" />
          </button>
        </div>
      </template>

      <MentionPicker v-else-if="panel === 'mention'" @confirm="onMention" @close="closePanel" />
    </div>
  </div>
</template>
