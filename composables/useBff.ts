/**
 * 走本站 /api/** 反代取数：服务端会从 httpOnly cookie 里补 token，
 * 所以浏览器端拿不到明文 token，SSR 与 CSR 用同一套调用。
 * 后端（nginx 反代 Java）回的是 text/plain，故统一 text → JSON.parse。
 */
type BffFetch = <T = unknown>(url: string, options?: {
  query?: Record<string, string>
  method?: string
  body?: BodyInit
  headers?: Record<string, string>
}) => Promise<T>

export function useBff() {
  // useRequestFetch 的 Nitro 路由重载在 TS 5.9 下会让类型比较爆栈；
  // BFF 只拼字面量路径，这里收窄成实际用到的调用形状。
  const raw = useRequestFetch() as unknown as BffFetch
  /** 本站反代统一挂在 /api 下，调用方只写上游路径（如 '/SProForum/postList'） */
  const url = (path: string) => '/api' + (path.startsWith('/') ? path : '/' + path)

  async function unwrap<T>(p: Promise<unknown>): Promise<T | null> {
    try {
      const v = await p
      if (typeof v === 'string') {
        if (!v) return null
        try {
          return JSON.parse(v) as T
        } catch {
          return null
        }
      }
      return (v as T) ?? null
    } catch {
      return null
    }
  }

  function get<T>(path: string, params: Record<string, unknown> = {}) {
    return unwrap<T>(raw(url(path), { query: params as Record<string, string> }))
  }

  /**
   * 与 App `utils/net.js` 同款：POST 一律 x-www-form-urlencoded。
   * 后端只认表单体，JSON 体会回「你没有操作权限」；对象/数组值按 App 习惯 JSON.stringify。
   */
  function post<T>(path: string, body: Record<string, unknown> = {}) {
    const form = new URLSearchParams()
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined || v === null) continue
      form.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v))
    }
    return unwrap<T>(raw(url(path), {
      method: 'POST',
      body: form,
      headers: { 'content-type': 'application/x-www-form-urlencoded' }
    }))
  }

  return { get, post }
}