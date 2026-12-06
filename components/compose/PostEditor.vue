<script setup lang="ts">
/**
 * 网页发帖富文本编辑器：对齐 App `components/cu-editor` 的工具栏与正文协议。
 *
 * 原生 `contenteditable`，不引入编辑器依赖。正文 HTML 的清洗在读取时用
 * `sanitizeRichHtml`，写入时保留 App 认识的结构（strong/b/i/u/s、h1-h4、
 * ul/ol/li、blockquote、hr、img、[link]/[music]/[file]/[hide]/[vip] 文本块）。
 */
import { collectMentionUids, MENTION_RE, type MentionUser } from '~/utils/mention'
import { owoItems } from '~/utils/owo'
import { blockHtml, escapeAttr } from '~/utils/postEditor'
import {
  SIZE_CSS,
  decorationState,
  denormalizeMarks,
  edgeText,
  explicitColor,
  explicitFontSize,
  hasFormatting,
  inlineState,
  insideHost,
  isLineBoundary,
  nodeEl,
  normalizeColor,
  normalizeMarks,
  pendingLineLimit,
  previousInlineText,
  sameColor,
  selectedTextSegments,
  selectionProbe,
  sizeKey,
  type Active,
  type InlineKey,
  type Panel,
  type Pending
} from '~/utils/editorDom'
import { createVisibilityFigure, hydrateVisibility, type VisibilityKind } from '~/utils/editorVisibility'
import { serializeEditorHtml } from '~/utils/editorSerialize'

const props = withDefaults(
  defineProps<{ initial?: string; placeholder?: string; maxImages?: number; toolbarSide?: boolean; toolbarTarget?: string }>(),
  { initial: '', placeholder: '输入正文内容', maxImages: 20, toolbarSide: false, toolbarTarget: '#compose-toolbar' }
)
const emit = defineEmits<{ update: [html: string]; note: [text: string] }>()

const badges = useUserBadges()
const host = ref<HTMLElement | null>(null)
const sideViewport = ref(false)
let toolsMq: MediaQueryList | null = null
const teleportTools = computed(() => props.toolbarSide && sideViewport.value)

function syncToolsViewport() {
  sideViewport.value = !!toolsMq?.matches
}
const source = ref(props.initial || '')
const panel = ref<Panel>('none')
const note = ref('')
const emojiGroup = ref<OwoGroupKey>('paopao')
const active = reactive<Active>({ bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, block: 'p', size: '3', color: '', background: '', lineHeight: '1.5', align: '' })
const pending = reactive<Pending>({ bold: false, italic: false, underline: false, strike: false, size: '3', color: '', background: '' })
let pendingSpan: HTMLElement | null = null
let composing = false
const form = reactive({ hideText: '', vipText: '' })
const savedRange = shallowRef<Range | null>(null)
let activeFrame = 0
let activeTimer = 0

const EMOJI = [...owoItems('paopao'), ...owoItems('adai'), ...owoItems('alu'), ...owoItems('quyinniang')]
  .sort((a, b) => b.code.length - a.code.length)

function setNote(text: string) {
  note.value = text
  emit('note', text)
}

const {
  form: mediaForm,
  uploading,
  uploadImages,
  onImages,
  onVideoFile,
  onVideoPoster,
  onMusicFile,
  onMusicPoster,
  onFile,
  insertVideo,
  insertMusic,
  insertFile,
  insertLink,
  insertExternalImages
} = useEditorMedia({
  maxImages: () => props.maxImages,
  serialize,
  insertHtml,
  setNote,
  closePanel
})

function resetPending() {
  pending.bold = false
  pending.italic = false
  pending.underline = false
  pending.strike = false
  pending.size = active.size || '3'
  pending.color = active.color || ''
  pending.background = ''
}

function defaultColor(): string {
  return host.value ? normalizeColor(getComputedStyle(host.value).color) : ''
}

function defaultFontSize(): string {
  return host.value ? getComputedStyle(host.value).fontSize : ''
}

function elementBackground(node: Node | null): string {
  const el = nodeEl(node)
  if (!el) return ''
  const color = normalizeColor(getComputedStyle(el).backgroundColor)
  return /^rgba\(0, 0, 0, 0\)$/.test(color) ? '' : color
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
  if (pending.background) span.style.backgroundColor = pending.background
  else span.style.removeProperty('background-color')
  if (!span.className) span.removeAttribute('class')
}

function readPendingSpan(span: HTMLElement) {
  const weight = span.style.fontWeight
  active.bold = weight === 'bold' || Number(weight) >= 600
  active.italic = span.style.fontStyle === 'italic'
  active.underline = span.classList.contains('ce-u')
  active.strike = span.classList.contains('ce-s')
  active.size = sizeKey(getComputedStyle(span).fontSize)
  active.color = sameColor(span.style.color, defaultColor()) ? '' : span.style.color
  active.background = /^rgba\(0, 0, 0, 0\)$/.test(span.style.backgroundColor) ? '' : span.style.backgroundColor
}

function hasPendingPayload(span: HTMLElement): boolean {
  const text = (span.textContent || '').replace(/\u200b/g, '')
  return text.length > 0 || Boolean(span.querySelector('img, .ce-mention, video, audio, iframe, a'))
}

function stripPendingMarker(span: HTMLElement) {
  const sel = window.getSelection()
  const range = sel?.rangeCount ? sel.getRangeAt(0) : null
  const anchor = range?.collapsed && range.startContainer instanceof Text && span.contains(range.startContainer)
    ? { node: range.startContainer, offset: range.startOffset }
    : null
  const removedBefore = anchor
    ? (anchor.node.nodeValue?.slice(0, anchor.offset).match(/\u200b/g) || []).length
    : 0

  const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.nodeValue?.includes('\u200b')) continue
    node.nodeValue = node.nodeValue.replace(/\u200b/g, '')
    if (!node.nodeValue) node.parentNode?.removeChild(node)
  }

  // 改 textContent 会让浏览器把光标退回节点开头；按删掉的标记数把光标挪回原位置。
  if (anchor?.node.isConnected && sel) {
    const offset = Math.max(0, Math.min(anchor.node.nodeValue?.length || 0, anchor.offset - removedBefore))
    const restored = document.createRange()
    restored.setStart(anchor.node, offset)
    restored.collapse(true)
    sel.removeAllRanges()
    sel.addRange(restored)
  }
}

function cleanupPending() {
  const span = pendingSpan?.isConnected ? pendingSpan : (host.value?.querySelector('[data-ce-pending]') as HTMLElement | null)
  if (span) {
    if (!hasPendingPayload(span)) span.remove()
    else {
      stripPendingMarker(span)
      span.classList.remove('ce-pending')
      if (!span.className) span.removeAttribute('class')
      delete span.dataset.cePending
    }
  }
  pendingSpan = null
  resetPending()
}

function caretInPending(span: HTMLElement, range: Range): boolean {
  if (span.contains(range.startContainer)) return true
  const parent = span.parentNode
  const limit = pendingLineLimit(host.value!, span)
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
  let deco = decoratedAncestor(span)
  while (deco) {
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
  if (!sel.rangeCount || !insideHost(host.value, sel.getRangeAt(0).commonAncestorContainer)) {
    el.focus()
    const end = document.createRange()
    end.selectNodeContents(el)
    end.collapse(false)
    sel.removeAllRanges()
    sel.addRange(end)
  }
  const range = sel.rangeCount ? sel.getRangeAt(0) : null
  if (!range || !range.collapsed || !insideHost(host.value, range.commonAncestorContainer)) return null

  pending.bold = active.bold
  pending.italic = active.italic
  pending.underline = active.underline
  pending.strike = active.strike
  pending.size = active.size
  pending.color = active.color
  pending.background = active.background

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
  // 代码块内的文本保持纯文本，工具栏不往里塞 strong/span。
  if (codeBlockAtCaret()) return
  const sel = window.getSelection()
  const range = sel?.rangeCount ? sel.getRangeAt(0) : null
  if (range && !range.collapsed && insideHost(host.value, range.commonAncestorContainer)) {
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
  active.background = pending.background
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
  active.background = ''
  active.lineHeight = '1.5'
  active.align = ''
}

function editorUiHasFocus(): boolean {
  const root = host.value?.closest('.ce')
  const activeEl = document.activeElement
  return Boolean(root && activeEl instanceof HTMLElement && activeEl !== host.value && root.contains(activeEl))
}

function updateActive() {
  const sel = window.getSelection()
  if (pendingSpan?.isConnected && editorUiHasFocus()) {
    readPendingSpan(pendingSpan)
    updateActivePosition(pendingSpan)
    return
  }
  if (!sel || !sel.rangeCount || !insideHost(host.value, sel.getRangeAt(0).commonAncestorContainer)) {
    // 点工具栏/面板会把焦点移出正文，savedRange 仍指向正文；此时不能把待用格式清掉。
    if (editorUiHasFocus()) return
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
    // 光标已经在 pending 内时不要重新落点：输入第一个字符后 selectionchange 可能先于 input，
    // 这时把光标拉回 ZWSP 后面会落到刚输入字符的前面。
    if (!livePending.contains(range.startContainer)) focusPending(livePending)
    readPendingSpan(livePending)
    updateActivePosition(livePending)
    return
  }
  if (pendingSpan?.isConnected) cleanupPending()
  const probe = selectionProbe(host.value!, range)
  if (range.collapsed) {
    const inline = inlineState(probe)
    active.bold = inline.bold
    active.italic = inline.italic
  } else {
    active.bold = document.queryCommandState('bold')
    active.italic = document.queryCommandState('italic')
  }
  const mark = decorationState(host.value, probe)
  active.underline = mark.underline
  active.strike = mark.strike
  active.ul = document.queryCommandState('insertUnorderedList')
  active.ol = document.queryCommandState('insertOrderedList')
  const block = nodeEl(probe)?.closest('h1,h2,h3,h4,p,li,blockquote,div')
  active.block = /^H[1-4]$/.test(block?.tagName || '') ? (block as HTMLElement).tagName.toLowerCase() : 'p'
  active.size = sizeKey(explicitFontSize(host.value, probe))
  const color = explicitColor(host.value, probe)
  active.color = sameColor(color, defaultColor()) ? '' : color
  active.background = elementBackground(probe)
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

/** 少数浏览器会把“格式文字末尾”的点击落成后一个文本节点的 offset 0，主动归一到前一段格式文字末尾 */
function normalizeCaretBoundary() {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return
  const range = sel.getRangeAt(0)
  if (!range.collapsed || !insideHost(host.value, range.startContainer)) return
  const start = range.startContainer
  let prev: Text | null = null
  if (start instanceof Text && range.startOffset === 0) {
    prev = previousInlineText(host.value!, start)
  } else if (start instanceof Element && range.startOffset > 0) {
    const before = start.childNodes[range.startOffset - 1]
    if (!isLineBoundary(before)) prev = edgeText(before, true)
  }
  if (!prev || prev === start || !hasFormatting(host.value, prev)) return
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
  if (!insideHost(host.value, range.commonAncestorContainer)) return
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
  if (!el || !range || !insideHost(host.value, range.commonAncestorContainer)) return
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
  hydrateVisibility(el)
  normalizeMarks(el)
  hydrateEmoji()
  void hydrateMentions()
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
  return el ? serializeEditorHtml(el) : ''
}

function onInput(ev?: Event) {
  // 中文输入法组合期间 DOM 会反复变化，此时清理 pending / 重算 active 会把组合中的光标和状态打乱；
  // 等 compositionend 后再统一收尾。
  if (composing || (ev instanceof InputEvent && ev.isComposing)) return
  const spans = host.value?.querySelectorAll<HTMLElement>('[data-ce-pending]') || []
  for (const span of spans) {
    if (!hasPendingPayload(span)) {
      span.remove()
      continue
    }
    stripPendingMarker(span)
    span.classList.remove('ce-pending')
    if (!span.className) span.removeAttribute('class')
    delete span.dataset.cePending
  }
  if (spans.length) {
    pendingSpan = null
    resetPending()
  }
  sync()
  // 输入事件可能早于浏览器把选区落到新字符之后；下一帧按稳定后的光标再刷新一次工具栏。
  scheduleActive()
}

function onCompositionStart() {
  composing = true
}

function onCompositionEnd() {
  composing = false
  onInput()
  scheduleActive()
}

function sync() {
  emit('update', serialize())
  updateActive()
}

function exec(command: string, value?: string) {
  if (codeBlockAtCaret() && /^(insertUnorderedList|insertOrderedList|indent|outdent|justify)/.test(command)) return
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
  const current = sel && sel.rangeCount ? sel.getRangeAt(0) : null
  const block = nodeEl(current?.startContainer || null)?.closest('h1,h2,h3,h4,blockquote') || null
  if (block && /^H[1-4]$/.test(block.tagName)) document.execCommand('formatBlock', false, 'p')
  const afterFormat = sel && sel.rangeCount ? sel.getRangeAt(0) : current
  let styleNode = nodeEl(afterFormat?.startContainer || null)?.closest('h1,h2,h3,h4,p,li,blockquote,div')
  while (styleNode && styleNode !== host.value) {
    if (styleNode instanceof HTMLElement) {
      styleNode.style.lineHeight = ''
      styleNode.style.textAlign = ''
      if (!styleNode.style.length) styleNode.removeAttribute('style')
    }
    styleNode = styleNode.parentElement?.closest('h1,h2,h3,h4,p,li,blockquote,div') || null
  }
  sync()
  rememberSelection()
}

function applyBlock(tag: string) {
  if (codeBlockAtCaret()) return
  exec('formatBlock', `<${tag}>`)
}

type TextStylePatch = { size?: string; color?: string; background?: string }

/** 选中文字按字符包一层样式，避免原生 fontSize/foreColor 改整行或留下旧字号 */
function applySelectionStyle(patch: TextStylePatch): boolean {
  restoreSelection()
  const sel = window.getSelection()
  if (!sel?.rangeCount) return false
  const range = sel.getRangeAt(0)
  if (range.collapsed || !insideHost(host.value, range.commonAncestorContainer)) return false
  cleanupPending()
  const liveSelection = window.getSelection()
  const live = liveSelection?.rangeCount ? liveSelection.getRangeAt(0) : range
  const segments = selectedTextSegments(host.value!, live)
  if (!segments.length) return false
  const wrapped: HTMLElement[] = []
  for (const segment of segments) {
    const span = document.createElement('span')
    if (patch.size !== undefined) {
      span.style.fontSize = patch.size === '3' ? defaultFontSize() : (SIZE_CSS[patch.size] || defaultFontSize())
    }
    if (patch.color !== undefined) span.style.color = patch.color || defaultColor()
    if (patch.background !== undefined) {
      if (patch.background) span.style.backgroundColor = patch.background
      else span.style.removeProperty('background-color')
    }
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
  return true
}

function applyPendingStyle(patch: TextStylePatch) {
  const span = (pendingSpan?.isConnected ? pendingSpan : host.value?.querySelector<HTMLElement>('[data-ce-pending]')) || ensurePendingSpan()
  if (!span) return
  if (patch.size !== undefined) pending.size = patch.size
  if (patch.color !== undefined) pending.color = patch.color
  if (patch.background !== undefined) pending.background = patch.background
  stylePendingSpan(span)
  active.size = pending.size
  active.color = sameColor(pending.color, defaultColor()) ? '' : pending.color
  active.background = pending.background
  updateActivePosition(span)
  sync()
}

function applySize(value: string) {
  if (codeBlockAtCaret()) return
  if (applySelectionStyle({ size: value })) return
  applyPendingStyle({ size: value })
}

function applyColor(color: string, background = false) {
  if (codeBlockAtCaret()) return
  if (applySelectionStyle(background ? { background: color } : { color })) return
  applyPendingStyle(background ? { background: color } : { color })
}

/** 行高只作用于当前块；跨块选区取起点所在块，和 App 的块级行高一致 */
function applyLineHeight(value: string) {
  if (codeBlockAtCaret()) return
  restoreSelection()
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount || !host.value) return
  const block = nodeEl(sel.getRangeAt(0).startContainer)?.closest('p,h1,h2,h3,h4,div,li,blockquote')
  if (block && host.value.contains(block)) (block as HTMLElement).style.lineHeight = value
  sync()
}

/**
 * 空编辑器第一次输入时浏览器会把文字直接放进 contenteditable 根节点，
 * 没有 p/div 包裹。这里把根节点里的行内内容收进普通段落，避免首行没有块级落点，
 * 也避免首行格式在序列化时丢失。
 */
function normalizeRootBlocks() {
  const hostEl = host.value
  if (!hostEl) return
  const sel = window.getSelection()
  const range = sel?.rangeCount ? sel.getRangeAt(0).cloneRange() : null
  let run: Node[] = []
  const flush = () => {
    if (!run.length) return
    const paragraph = document.createElement('p')
    hostEl.insertBefore(paragraph, run[0])
    for (const node of run) paragraph.appendChild(node)
    run = []
  }
  for (const node of Array.from(hostEl.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!(node.textContent || '').replace(/[\u200b\u00a0]/g, '').trim()) continue
      run.push(node)
      continue
    }
    if (node instanceof HTMLElement && /^(P|DIV|H[1-4]|UL|OL|LI|BLOCKQUOTE|PRE|HR|FIGURE|TABLE)$/.test(node.tagName)) {
      flush()
      continue
    }
    if (node instanceof HTMLElement) run.push(node)
    else flush()
  }
  flush()
  if (range && sel) {
    sel.removeAllRanges()
    sel.addRange(range)
  }
}

/** 协议块/媒体都是块级内容：插到当前段落之后，避免 execCommand 在行内标签里把顺序插反 */
function insertHtml(html: string) {
  restoreSelection()
  normalizeRootBlocks()
  const sel = window.getSelection()
  let block = nodeEl(sel?.anchorNode || null)?.closest('p,div,h1,h2,h3,h4,li,blockquote,pre')
  if (block?.tagName === 'LI') block = block.closest('ul,ol') || block
  const holder = document.createElement('div')
  holder.innerHTML = html
  const nodes = Array.from(holder.childNodes)
  if (!nodes.length) return
  let last: Node = block && host.value?.contains(block) ? block : (host.value as HTMLElement)
  if (last === host.value) {
    for (const node of nodes) last.appendChild(node)
    last = nodes[nodes.length - 1]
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

/** 当前光标是否在代码块里；代码块内的回车/缩进要按纯文本处理。 */
function codeBlockAtCaret(): HTMLElement | null {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return null
  const pre = nodeEl(sel.getRangeAt(0).startContainer)?.closest('pre')
  return pre instanceof HTMLElement && host.value?.contains(pre) ? pre : null
}

function focusCodeBlock(pre: HTMLElement) {
  const code = pre.querySelector('code') || pre
  host.value?.focus()
  const sel = window.getSelection()
  if (!sel) return
  const range = document.createRange()
  const tail = code.lastChild
  if (tail?.nodeName === 'BR') range.setStartBefore(tail)
  else {
    range.selectNodeContents(code)
    range.collapse(false)
  }
  sel.removeAllRanges()
  sel.addRange(range)
}

function focusParagraph(p: HTMLElement) {
  host.value?.focus()
  const sel = window.getSelection()
  if (!sel) return
  const range = document.createRange()
  range.selectNodeContents(p)
  range.collapse(false)
  sel.removeAllRanges()
  sel.addRange(range)
}

/** 代码块内回车不拆段、不继承任何行内格式，只插入一个代码换行。 */
function insertCodeNewline() {
  if (!codeBlockAtCaret() || insertingLine) return
  insertingLine = true
  try {
    document.execCommand('insertLineBreak')
  } finally {
    insertingLine = false
  }
  sync()
  rememberSelection()
}

function insertCodeText(text: string) {
  if (insertingLine) return
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n')
  insertingLine = true
  try {
    lines.forEach((line, index) => {
      if (index > 0) document.execCommand('insertLineBreak')
      if (line) document.execCommand('insertText', false, line)
    })
  } finally {
    insertingLine = false
  }
}

/** 已在代码块里再点一次代码块，就把光标送回下面的普通段落。 */
function exitCodeBlock(pre: HTMLElement) {
  const next = pre.nextElementSibling
  if (next instanceof HTMLElement && next.tagName === 'P' && !hasLineContent(next)) {
    // 空代码块再点一次按钮就移除；有内容的代码块保留，光标回到下面的普通段落。
    if (!hasLineContent(pre)) pre.remove()
    focusParagraph(next)
    sync()
    rememberSelection()
    return
  }
  const paragraph = document.createElement('p')
  paragraph.appendChild(document.createElement('br'))
  if ((pre.textContent || '').replace(/[\u200b\u00a0]/g, '').trim()) pre.after(paragraph)
  else pre.replaceWith(paragraph)
  focusParagraph(paragraph)
  sync()
  rememberSelection()
}

function insertCodeBlock() {
  const current = codeBlockAtCaret()
  if (current) {
    exitCodeBlock(current)
    return
  }
  // 用块级插入函数保证代码块后面始终有一个可落字的普通段落。
  insertHtml('<pre><code><br></code></pre>')
  const sel = window.getSelection()
  const tail = nodeEl(sel?.anchorNode || null)?.closest('p')
  const pre = tail?.previousElementSibling
  if (pre instanceof HTMLElement && pre.tagName === 'PRE') focusCodeBlock(pre)
  sync()
  rememberSelection()
}

const LINE_BLOCK_SELECTOR = 'p,h1,h2,h3,h4,li,blockquote,pre,div'
const INLINE_FORMAT_SELECTOR = 'strong,b,i,em,u,s,strike,del,span,font,a'
let insertingLine = false

function blockAtCaret(): HTMLElement | null {
  const sel = window.getSelection()
  if (!sel?.rangeCount || !insideHost(host.value, sel.getRangeAt(0).startContainer)) return null
  const block = nodeEl(sel.getRangeAt(0).startContainer)?.closest(LINE_BLOCK_SELECTOR)
  return block instanceof HTMLElement && block !== host.value ? block : null
}

function hasLineContent(el: HTMLElement): boolean {
  return Boolean(
    (el.textContent || '').replace(/[\u200b\u00a0]/g, '').trim().length
    || el.querySelector('img,video,audio,iframe,hr,.ce-mention,.ce-emoji')
  )
}

/** 清掉新段落里由上一行带下来的行内格式，避免空 <strong>/<span> 继续吃掉输入 */
function cleanNewLineBlock(block: HTMLElement): HTMLElement {
  // 标题和浏览器生成的 div 都改成普通段落；列表/引用/代码块保留结构。
  if (/^(H[1-4]|DIV)$/.test(block.tagName)) {
    document.execCommand('formatBlock', false, 'p')
    const afterFormat = blockAtCaret()
    if (afterFormat) block = afterFormat
  }
  if (/^(H[1-4]|DIV)$/.test(block.tagName)) {
    const paragraph = document.createElement('p')
    while (block.firstChild) paragraph.appendChild(block.firstChild)
    block.replaceWith(paragraph)
    block = paragraph
  }

  block.removeAttribute('style')
  block.classList.remove('ce-u', 'ce-s')

  // 从深到浅删除空的格式壳；内容（图片、mention、表情）不删。
  const inlineNodes = Array.from(block.querySelectorAll<HTMLElement>(INLINE_FORMAT_SELECTOR)).reverse()
  for (const node of inlineNodes) {
    if (!node.isConnected || hasLineContent(node)) continue
    node.remove()
  }

  if (!hasLineContent(block)) {
    block.replaceChildren(document.createElement('br'))
    return block
  }

  // 有后半段文字时，在段首放一个无格式的零宽文本作为落点；
  // 否则浏览器会把光标自动并进后面的 <strong>/<span>，继续输入又会继承格式。
  const marker = document.createTextNode('\u200b')
  block.insertBefore(marker, block.firstChild)
  const range = document.createRange()
  range.setStart(marker, 1)
  range.collapse(true)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
  return block
}

/**
 * 回车/Shift+回车/移动端换行都走这里：
 * 先让浏览器完成段落拆分（保留 undo），再把新段落恢复成无行内格式的普通段落。
 */
function insertCleanLine() {
  if (insertingLine) return
  // 空编辑器第一次输入时，光标可能直接落在 contenteditable 根节点的裸文本里，
  // 还没有 p/div 包裹；这种情况也要放行，让浏览器先拆段，再把新段清理成 p。
  const sel = window.getSelection()
  if (!sel?.rangeCount || !insideHost(host.value, sel.getRangeAt(0).startContainer)) return
  normalizeRootBlocks()
  const before = blockAtCaret()
  cleanupPending()
  insertingLine = true
  try {
    // 这里不能用工具栏的 savedRange：打字后 selectionchange 才是最新落点，
    // savedRange 可能还停在上一次点击的位置，会把新段落插到错误的地方。
    document.execCommand('insertParagraph')
  } finally {
    insertingLine = false
  }
  const after = blockAtCaret()
  if (after && after !== before) cleanNewLineBlock(after)
  resetActive()
  active.block = 'p'
  sync()
  rememberSelection()
}

function openPanel(next: Panel) {
  rememberSelection()
  const sel = window.getSelection()
  const picked = sel && sel.rangeCount ? String(sel.getRangeAt(0).toString() || '').trim() : ''
  if (next === 'link' && picked) mediaForm.linkText = picked
  panel.value = next
}

function closePanel() {
  panel.value = 'none'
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
  // 代码块里粘贴保持纯文本和原换行，不把上一行的格式带进来。
  if (codeBlockAtCaret()) {
    insertCodeText(text)
    sync()
    rememberSelection()
    return
  }
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  if (lines.length === 1) {
    insertText(text)
    return
  }
  // 多行纯文本按段粘贴：第一行沿用当前格式，后续行不再继承上一行的行内格式。
  insertText(lines[0])
  for (let i = 1; i < lines.length; i += 1) {
    insertCleanLine()
    if (lines[i]) insertText(lines[i])
  }
}

function onDrop(ev: DragEvent) {
  const files = Array.from(ev.dataTransfer?.files || []).filter((file) => file.type.startsWith('image/'))
  if (!files.length) return
  ev.preventDefault()
  void uploadImages(files)
}

function onKeydown(ev: KeyboardEvent) {
  const inCode = codeBlockAtCaret()
  if (inCode && ev.key === 'Tab' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
    ev.preventDefault()
    document.execCommand('insertText', false, '  ')
    sync()
    rememberSelection()
    return
  }
  if (inCode && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !ev.altKey) {
    ev.preventDefault()
    exitCodeBlock(inCode)
    return
  }
  if (
    ev.key === 'Enter'
    && !ev.isComposing
    && ev.keyCode !== 229
    && !ev.ctrlKey
    && !ev.metaKey
    && !ev.altKey
  ) {
    ev.preventDefault()
    // 代码块里的回车是代码换行；普通文本仍按新段落处理，不能继承上一行格式。
    if (inCode) insertCodeNewline()
    else insertCleanLine()
    return
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') {
    ev.preventDefault()
    toggleInline('bold')
  }
}

function onBeforeInput(ev: InputEvent) {
  if (composing || insertingLine) return
  if (ev.inputType !== 'insertParagraph' && ev.inputType !== 'insertLineBreak') return
  // 移动端键盘/输入法可能不派发可识别的 Enter keydown，用 beforeinput 兜底。
  ev.preventDefault()
  if (codeBlockAtCaret()) insertCodeNewline()
  else insertCleanLine()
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
  if (props.toolbarSide) {
    toolsMq = window.matchMedia('(min-width: 72.0625rem)')
    syncToolsViewport()
    toolsMq.addEventListener('change', syncToolsViewport)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', scheduleActive)
  toolsMq?.removeEventListener('change', syncToolsViewport)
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
      hydrateVisibility(el)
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
    <Teleport :to="toolbarTarget" :disabled="!teleportTools">
      <ComposeEditorToolbar
        :active="active"
        @remember="rememberSelection"
        @inline="toggleInline"
        @block="applyBlock"
        @size="applySize"
        @color="openPanel('color')"
        @exec="exec"
        @line-height="applyLineHeight"
        @checklist="insertChecklist"
        @clear="clearFormat"
        @divider="insertDivider"
        @code="insertCodeBlock"
        @panel="openPanel"
      />
    </Teleport>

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
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
        @beforeinput="onBeforeInput"
        @keydown="onKeydown"
        @keyup="rememberSelection"
        @pointerup="onHostMouseUp"
        @focus="rememberSelection"
        @blur="rememberSelection"
        @click="onHostClick"
        @paste="onPaste"
      />
      <p v-if="uploading" class="ce__uploading">上传中…</p>
    </div>

    <p v-if="note" class="ce__note">{{ note }}</p>

    <ComposeEditorPanels
      v-if="panel !== 'none'"
      :panel="panel"
      :active="active"
      :uploading="uploading"
      :media-form="mediaForm"
      :hide-form="form"
      :emoji-group="emojiGroup"
      @remember="rememberSelection"
      @close="closePanel"
      @external-images="insertExternalImages"
      @images="onImages"
      @video-file="onVideoFile"
      @video-poster="onVideoPoster"
      @music-file="onMusicFile"
      @music-poster="onMusicPoster"
      @file="onFile"
      @insert-video="insertVideo"
      @insert-music="insertMusic"
      @insert-file="insertFile"
      @insert-link="insertLink"
      @insert-hide="insertHide"
      @insert-vip="insertVip"
      @color="applyColor"
      @insert-emoji="insertEmoji"
      @emoji-group="emojiGroup = $event"
      @mention="onMention"
    />
  </div>
</template>
