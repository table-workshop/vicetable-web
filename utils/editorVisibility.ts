/** 编辑器里的 [hide]/[vip] 预览块：DOM 构造、历史短码回填、保存还原。 */

export type VisibilityKind = 'hide' | 'vip'

const VISIBILITY_META: Record<VisibilityKind, { label: string; hint: string }> = {
  hide: { label: '回复可见', hint: '读者评论后解锁' },
  vip: { label: '会员可见', hint: '仅会员可读' }
}

export function createVisibilityFigure(kind: VisibilityKind, body?: DocumentFragment): HTMLElement {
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

/** 把正文里历史遗留的 [hide]/[vip] 短码换成可编辑的预览块；保存时再还原。 */
export function hydrateVisibility(root: HTMLElement) {
  while (true) {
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

/** 把编辑器预览块还原成 App 认识的 [hide]…[/hide] 文本块。 */
export function serializeVisibility(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.ce-visibility[data-ce-visibility]').forEach((block) => {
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
}
