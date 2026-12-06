import { denormalizeMarks } from '~/utils/editorDom'
import { serializeVisibility } from '~/utils/editorVisibility'
import { trimEmptyParagraphs } from '~/utils/postEditor'

/** 编辑器 DOM → 入库 HTML：去掉编辑器专用节点，保留 App 认识的协议与标签。 */
export function serializeEditorHtml(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement
  denormalizeMarks(clone)
  serializeVisibility(clone)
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
  clone.querySelectorAll('[class]').forEach((node) => {
    if (!node.getAttribute('class')?.trim()) node.removeAttribute('class')
  })
  clone.querySelectorAll('[style]').forEach((node) => {
    if (!node.getAttribute('style')?.trim()) node.removeAttribute('style')
  })
  clone.querySelectorAll('[contenteditable]').forEach((node) => node.removeAttribute('contenteditable'))
  clone.querySelectorAll('.ce-placeholder').forEach((node) => node.remove())
  // 空代码块不发布：用户点开后又没写内容时，正文里不该留下一个空盒子。
  clone.querySelectorAll('pre').forEach((pre) => {
    const code = pre.querySelector('code') || pre
    const text = (code.textContent || '').replace(/[\u200b\u00a0]/g, '').trim()
    if (!text && !code.querySelector('img,video,audio')) pre.remove()
  })
  return trimEmptyParagraphs(clone.innerHTML)
}
