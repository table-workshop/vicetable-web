/**
 * 发帖编辑器与 App `cu-editor` 的公共纯函数部分。
 *
 * App 的正文是一段 HTML（不是 Markdown），换行在提交前被编码成 `||rn||`；
 * 历史帖子还有纯文本帖，因此读取时要先解码、无标签的按换行转 `<br>`。
 * 富文本标签/样式最终以 `sanitizeRichHtml` 为准，这里只处理编辑器需要的归一化。
 */
import { plainToHtml, sanitizeRichHtml } from '~/utils/richText'

/** App `addPost.vue` 提交前的换行编码；读取侧必须还原 */
export function decodeStoredText(raw: string | null | undefined): string {
  return String(raw || '').replace(/\|\|rn\|\|/g, '\n')
}

/** 帖子正文 → 可编辑 HTML：保留已有标签，纯文本按行转换行 */
export function editorSource(raw: string | null | undefined): string {
  const text = decodeStoredText(raw).trim()
  if (!text) return ''
  const html = /<[a-z!/]/i.test(text) ? sanitizeRichHtml(text) : plainToHtml(text)
  return trimEmptyParagraphs(html)
}

/** 去掉编辑器失焦/回车留下的尾部空段，正文判空与保存都用它 */
export function trimEmptyParagraphs(html: string): string {
  let out = String(html || '').trim()
  let prev = ''
  while (out !== prev) {
    prev = out
    out = out.replace(/(<p[^>]*>\s*(<br\s*\/?>)?\s*<\/p>\s*)+$/i, '').trim()
    out = out.replace(/(<div[^>]*>\s*(<br\s*\/?>)?\s*<\/div>\s*)+$/i, '').trim()
  }
  return out
}

/** 正文是否有可发布内容：图片/视频/音频/分割线都算，空 `<p><br></p>` 不算 */
export function isEditorEmpty(html: string): boolean {
  const src = String(html || '')
  if (/<(img|video|audio|hr)\b/i.test(src)) return false
  if (/\[MEDIA_SLOT_\d+\]/.test(src)) return false
  return src
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u200b/g, '')
    .trim() === ''
}

/** 编辑器里已有多少张正文图（表情图、视频封面另算） */
export function countEditorImages(html: string): number {
  return (
    String(html || '').match(/<img\b(?![^>]*class="[^"]*ce-emoji)(?![^>]*alt="[^"]*type=video)/gi) || []
  ).length
}

/** 编辑器里已有多少个视频封面；App 只允许一条视频 */
export function countEditorVideos(html: string): number {
  return (String(html || '').match(/<img\b[^>]*alt="[^"]*type=video/gi) || []).length
}

/** 纯文本 → 协议块 HTML：每行一个 `<br>`，和 App 的文本协议读取侧完全兼容 */
export function blockHtml(text: string): string {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n')
  return '<p>' + lines.map((line) => plainToHtml(line)).join('<br>') + '</p>'
}

/** 用户输入的属性值在拼进 HTML 前统一转义 */
export function escapeAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
