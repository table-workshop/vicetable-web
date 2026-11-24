export interface TextBlock {
  type: 'text'
  text: string
}
export interface ImageBlock {
  type: 'image'
  src: string
  alt: string
}
export type ContentBlock = TextBlock | ImageBlock

/**
 * 把后端返回的富文本拆成“段落 + 图片”的块序列，用于安全渲染。
 * 直接 v-html 会执行用户提交的任何标签，所以这里只保留文字与图片地址。
 */
export function htmlToBlocks(html: string): ContentBlock[] {
  const blocks: ContentBlock[] = []
  if (!html) return blocks

  const parts = html
    .replace(/\r/g, '')
    .split(/<\/p>|<br\s*\/?>|<\/div>/i)

  for (const raw of parts) {
    const images = [...raw.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)]
    let text = raw
      .replace(/<img[^>]*>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim()

    if (text) blocks.push({ type: 'text', text })
    for (const m of images) {
      blocks.push({ type: 'image', src: m[1], alt: '' })
    }
  }
  return blocks
}

export function plainText(html: string): string {
  return htmlToBlocks(html)
    .filter((b): b is TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join(' ')
}