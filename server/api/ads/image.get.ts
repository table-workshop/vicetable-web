/**
 * 轮播广告图代理：App 里这块走插件自带的 PHP 接口
 * （`utils/api.js:1562 SPadimg()` = `https://gtaadmin.tbwork.cn/Plugins/sy_starpro/api.php?act=adimg2`，
 * 返回 {adimage1..6, adimage_sl, link_url1..6}）。
 * 那是另一个域名、没有 CORS，浏览器直连会被拦，所以在这里服务端取一次再按 App 的规则映射：
 * App（pages/tabPage/home.vue:1965-1985）按 adimage_sl 循环 push {url: adimageN, zt: link_urlN}。
 */
const AD_IMG_ENDPOINT = 'https://gtaadmin.tbwork.cn/Plugins/sy_starpro/api.php?act=adimg2'

type AdImageBody = Record<string, string | number | undefined>

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  try {
    const res = await fetch(AD_IMG_ENDPOINT, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(6000)
    })
    if (!res.ok) return { code: 0, data: [] as unknown[] }
    const body = (await res.json()) as AdImageBody
    const total = Number(body.adimage_sl || 0)
    const list: { img: string; url: string }[] = []
    for (let i = 1; i <= total; i++) {
      const img = String(body[`adimage${i}`] || '').trim()
      if (!img) continue
      list.push({ img, url: String(body[`link_url${i}`] || '').trim() })
    }
    return { code: 1, data: list }
  } catch {
    // 这个接口是第三方插件的老接口，挂了就当没有广告图，不影响首页
    return { code: 0, data: [] as unknown[] }
  }
})