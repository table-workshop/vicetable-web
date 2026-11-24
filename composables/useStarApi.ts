/**
 * StarPro API 客户端（服务端 / 客户端通用）。
 * 域名即授权：请求 https://gtaapi.tbwork.cn 时 Host 头就是白名单域名，
 * 所以 SSR 直连即可通过后端的“认证验证”门；浏览器端则依赖其 CORS 全开。
 *
 * 注意：nginx 反代回的是 text/plain，$fetch 会当成字符串返回，因此这里统一
 * 取文本再 JSON.parse，避免 code/data 字段丢失。
 */
export function useStarApi() {
  const config = useRuntimeConfig()
  const base = String(config.apiBase || config.public.apiBase)

  async function request<T>(path: string, init: RequestInit): Promise<T | null> {
    try {
      const res = await fetch(`${base}${path}`, { ...init, signal: AbortSignal.timeout(9000) })
      const text = await res.text()
      if (!text) return null
      try {
        return JSON.parse(text) as T
      } catch {
        console.warn('[starpro] 非 JSON 响应', path, text.slice(0, 120))
        return null
      }
    } catch (err) {
      console.warn('[starpro] 请求失败', path, (err as Error)?.message)
      return null
    }
  }

  async function get<T>(path: string, params: Record<string, unknown> = {}): Promise<T | null> {
    const search = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === '') continue
      search.append(k, typeof v === 'string' ? v : JSON.stringify(v))
    }
    const qs = search.toString()
    return request<T>(`${path}${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { accept: 'application/json' }
    })
  }

  async function post<T>(path: string, body: Record<string, unknown> = {}): Promise<T | null> {
    const form = new URLSearchParams()
    for (const [k, v] of Object.entries(body)) {
      form.append(k, typeof v === 'string' ? v : JSON.stringify(v))
    }
    return request<T>(path, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: form.toString()
    })
  }

  return { base, get, post }
}