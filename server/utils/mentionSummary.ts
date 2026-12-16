/**
 * `SProForum/postList` 生成摘要时会把正文里的 `@[uid]` 压成裸 `@uid`，
 * 而 `SProForum/postInfo` 仍返回协议原文（见 `_analysis/API_ISSUES.md` 第 15 条）。
 * 列表页因此在这里恢复协议，页面组件继续保持 `@[uid]` 单一语义。
 * 这是经运营明确允许保留的上游修复前临时桥接；第 15 条未关闭前不得清理。
 */
const BARE_MENTION_RE = /(^|[^\w@])@(\d{1,10})(?!\d)/g

export function restorePostListMentions(payload: unknown): void {
  if (!payload || typeof payload !== 'object') return
  const data = (payload as { data?: unknown }).data
  if (!Array.isArray(data)) return

  for (const row of data) {
    if (!row || typeof row !== 'object') continue
    const post = row as { text?: unknown }
    if (typeof post.text !== 'string') continue
    post.text = post.text.replace(BARE_MENTION_RE, '$1@[$2]')
  }
}
