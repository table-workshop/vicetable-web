/**
 * 复制纯文本。浏览器没有剪贴板 API、或权限被拒绝都会返回 false，
 * 由调用方决定提示什么——不能先提示「已复制」再悄悄失败。
 */
export async function copyText(text: string): Promise<boolean> {
  if (!import.meta.client || !navigator.clipboard) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
