/**
 * 走本站 /api/** 反代取数：服务端会从 httpOnly cookie 里补 token，
 * 所以浏览器端拿不到明文 token，SSR 与 CSR 用同一套调用。
 * 后端（nginx 反代 Java）回的是 text/plain，故统一 text → JSON.parse。
 */
export function useBff() {
  const raw = useRequestFetch()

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
    return unwrap<T>(raw(path, { query: params as Record<string, string> }))
  }

  function post<T>(path: string, body: Record<string, unknown> = {}) {
    return unwrap<T>(raw(path, { method: 'POST', body }))
  }

  return { get, post }
}