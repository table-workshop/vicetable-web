/**
 * 纯文本的截断与首字：按码点（code point）算，不切开代理对。
 * 头像首字、列表摘要、输入框长度上限都走这一份，别再各写一遍 `Array.from` / `slice(0,1)`。
 */

/** 去掉两端空白后按码点取第一个字形（名字是纯表情时也不会出半个代理对） */
export function firstGlyph(name?: string | null, fallback = '·'): string {
  const glyph = Array.from(String(name ?? '').trim())[0]
  return glyph || fallback
}

/** 头像首字的大写形态：打赏头像与用户榜等处共用一份 */
export function initialUpper(name?: string | null, fallback = '·'): string {
  return firstGlyph(name, fallback).toUpperCase()
}

/** 按码点截断，超出补省略号；不切断 emoji */
export function clipText(text: string | null | undefined, max: number, ellipsis = '…'): string {
  const chars = Array.from(String(text ?? ''))
  return chars.length > max ? chars.slice(0, max).join('').trimEnd() + ellipsis : chars.join('')
}

/**
 * 按 UTF-16 长度截断（服务端 `text.length` 与 `<textarea maxlength>` 的口径），
 * 只在切口落在代理对中间时丢掉那个半截字符——保证长度不超、又不产生乱码。
 */
export function clipUnits(text: string | null | undefined, max: number): string {
  const raw = String(text ?? '')
  if (raw.length <= max) return raw
  const cut = raw.slice(0, max)
  const last = cut.charCodeAt(cut.length - 1)
  // 高位代理孤悬在末尾：这个 emoji 被切掉一半，整颗丢掉
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}