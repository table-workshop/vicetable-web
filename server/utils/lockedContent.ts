/**
 * 列表/关注流不承载详情权限，隐藏块正文在这里切掉，避免进入 SSR payload。
 * 详情页的解锁逻辑不在这里，见 `composables/usePostDetail.ts`。
 */
export function stripLockedText(text: string): string {
  return text
    .replace(/\[hide\][\s\S]*?\[\/hide\]/gi, '(该内容评论后显示)')
    .replace(/\[vip\][\s\S]*?\[\/vip\]/gi, '(该内容仅会员可见)')
    .replace(/\bhide[\s\S]*?\/hide/gi, '(该内容评论后显示)')
    .replace(/\bvip[\s\S]*?\/vip/gi, '(该内容仅会员可见)')
}

export function redactPostRows(payload: unknown): void {
  if (!payload || typeof payload !== 'object') return
  const rows = (payload as { data?: unknown }).data
  if (!Array.isArray(rows)) return
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const post = row as { text?: unknown; title?: unknown }
    if (typeof post.text === 'string') post.text = stripLockedText(post.text)
    if (typeof post.title === 'string') post.title = stripLockedText(post.title)
  }
}
