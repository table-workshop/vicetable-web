<script setup lang="ts">
/**
 * 动态正文编辑器：textarea 的可见替代。
 * 显示层把 `@[uid]` 渲染成名字 chip，提交时仍还原成 App 的提及协议。
 */
import { ANY_MENTION_RE, collectMentionUids, type MentionUser } from '~/utils/mention'

const props = withDefaults(
  defineProps<{ modelValue: string; placeholder?: string; maxlength?: number }>(),
  { placeholder: '分享你现在的想法…', maxlength: 1000 }
)
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const host = ref<HTMLElement | null>(null)
const badges = useUserBadges()
let savedRange: Range | null = null
let rendering = false

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function labelOf(uid: number) {
  return badges.displayName(uid) || `用户${uid}`
}

function chip(uid: number, label: string) {
  return `<span class="ce-mention" contenteditable="false" data-uid="${uid}">@${escapeHtml(label)}</span>`
}

function chipNode(uid: number, label: string) {
  const el = document.createElement('span')
  el.className = 'ce-mention'
  el.contentEditable = 'false'
  el.dataset.uid = String(uid)
  el.textContent = `@${label}`
  return el
}

function htmlOf(text: string): string {
  const out: string[] = []
  let last = 0
  String(text || '').replace(ANY_MENTION_RE, (whole, token: string, legacy: string, offset: number) => {
    if (offset > last) out.push(escapeHtml(text.slice(last, offset)))
    const uid = Number(token || legacy)
    out.push(chip(uid, labelOf(uid)))
    last = offset + whole.length
    return whole
  })
  if (last < text.length) out.push(escapeHtml(text.slice(last)))
  return out.join('').replace(/\n/g, '<br>')
}

function isBlock(el: Element) {
  return ['DIV', 'P', 'LI', 'BLOCKQUOTE'].includes(el.tagName)
}

function textOf(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || ''
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as HTMLElement
  if (el.tagName === 'BR') return '\n'
  if (el.classList.contains('ce-mention')) return `@[${el.dataset.uid || '0'}]`
  let out = ''
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE && isBlock(child as Element) && out && !out.endsWith('\n')) out += '\n'
    out += textOf(child)
  }
  if (isBlock(el) && out && !out.endsWith('\n')) out += '\n'
  return out
}

function serialize(): string {
  const el = host.value
  if (!el) return ''
  return textOf(el).replace(/\n$/, '').replace(/\u200b/g, '')
}

function sync() {
  const next = serialize()
  const capped = props.maxlength > 0 ? next.slice(0, props.maxlength) : next
  if (capped !== next) {
    void render()
    return
  }
  emit('update:modelValue', next)
}

async function render() {
  const el = host.value
  if (!el || rendering) return
  rendering = true
  try {
    const text = props.modelValue || ''
    const uids = collectMentionUids([text])
    if (uids.length) await badges.ensure(uids)
    el.innerHTML = htmlOf(text)
  } finally {
    rendering = false
  }
}

function rememberSelection() {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return
  const range = sel.getRangeAt(0)
  if (host.value?.contains(range.commonAncestorContainer)) savedRange = range.cloneRange()
}

function selectionRange() {
  const el = host.value
  if (!el) return null
  if (savedRange && el.contains(savedRange.commonAncestorContainer)) return savedRange.cloneRange()
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  return range
}

function insertNodes(build: (fragment: DocumentFragment) => void) {
  const el = host.value
  const sel = window.getSelection()
  if (!el || !sel) return
  el.focus()
  const range = selectionRange()
  if (!range) return
  range.deleteContents()
  const fragment = document.createDocumentFragment()
  build(fragment)
  const last = fragment.lastChild
  range.insertNode(fragment)
  if (last) {
    const after = document.createRange()
    after.setStartAfter(last)
    after.collapse(true)
    sel.removeAllRanges()
    sel.addRange(after)
    savedRange = after.cloneRange()
  }
  sync()
}

function stripTrailingAt() {
  const range = selectionRange()
  if (!range || !range.collapsed) return
  const node = range.startContainer
  const offset = range.startOffset
  if (node.nodeType !== Node.TEXT_NODE || offset < 1) return
  if ((node.nodeValue || '')[offset - 1] !== '@') return
  const remove = document.createRange()
  remove.setStart(node, offset - 1)
  remove.setEnd(node, offset)
  remove.deleteContents()
  const after = document.createRange()
  after.setStart(node, offset - 1)
  after.collapse(true)
  savedRange = after.cloneRange()
}

function insertMentions(users: MentionUser[]) {
  if (!users.length) return
  stripTrailingAt()
  insertNodes((fragment) => {
    users.forEach((user, index) => {
      if (index > 0) fragment.append(document.createTextNode('\u00a0'))
      fragment.append(chipNode(Number(user.uid), user.name || `用户${user.uid}`))
    })
    fragment.append(document.createTextNode('\u00a0'))
  })
}

function insertEmoji(code: string) {
  insertNodes((fragment) => fragment.append(document.createTextNode(code)))
}

function onInput() {
  rememberSelection()
  sync()
}

function onPaste(ev: ClipboardEvent) {
  ev.preventDefault()
  const text = ev.clipboardData?.getData('text/plain') || ''
  if (!text) return
  insertNodes((fragment) => fragment.append(document.createTextNode(text)))
}

onMounted(() => void render())
watch(
  () => props.modelValue,
  (next) => {
    if (next === serialize()) return
    void render()
  }
)

defineExpose({ serialize, insertMentions, insertEmoji, focus: () => host.value?.focus() })
</script>

<template>
  <div
    ref="host"
    class="compose__field compose__text spc-editor"
    contenteditable="true"
    role="textbox"
    aria-multiline="true"
    :data-placeholder="placeholder"
    @input="onInput"
    @keyup="rememberSelection"
    @mouseup="rememberSelection"
    @blur="rememberSelection"
    @paste="onPaste"
  />
</template>
