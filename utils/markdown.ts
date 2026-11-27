/**
 * 帖子正文的 Markdown 渲染（App `pages/forum/info.vue:199,219` 用 mp-html 的 `:markdown="isMd == 1"`）。
 *
 * 只负责「Markdown → HTML」这一步；输出仍然要经过 `renderRich` 的白名单清洗再进 `v-html`，
 * 所以这里不额外信任 marked 的转义能力（marked 本身不做 XSS 防护）。
 */
import { marked } from 'marked'

export function renderMarkdown(raw: string): string {
  if (!raw) return ''
  const out = marked.parse(raw, { async: false, gfm: true, breaks: true })
  return typeof out === 'string' ? out : ''
}