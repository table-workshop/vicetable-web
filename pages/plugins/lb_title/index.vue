<script setup lang="ts">
interface PluginTitleItem {
  id: number
  name: string
  description: string
  text_color: string
  bg_color: string
  border_color: string
  icon: string
  price: number
  duration: number
  owned: number
  equipped: number
}

interface PluginTitlePayload {
  items: PluginTitleItem[]
  current: PluginTitleItem | null
  assets: number
  uid: number
  owned_ids: number[]
  currency: string
}

definePageMeta({ layout: 'default' })

const route = useRoute()
const token = useCookie('vt_token').value || ''
const tab = computed(() => (String(route.query.tab || '') === 'mine' ? 'mine' : 'store'))
const actionError = ref('')
const actionMessage = ref('')

/**
 * 后台域名由站点部署配置提供，不能写死：
 * 每个 StarPro 部署的 API 域名和后台域名都不同，且两者没有可靠的推导关系。
 * `NUXT_ADMIN_ORIGIN` 只在服务端读取；页面数据和购买/佩戴动作都走 SSR，
 * 后台域名不会进入浏览器包，也不需要浏览器跨域请求后台。
 */
const pluginOrigin = (() => {
  if (!import.meta.server) return ''
  const raw = String(process.env.NUXT_ADMIN_ORIGIN || '').trim()
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return url.origin
  } catch {
    return ''
  }
})()
const pluginApi = pluginOrigin ? `${pluginOrigin}/Plugins/lb_title/index.php` : ''

async function callPlugin<T>(action: string, extra: Record<string, string | number> = {}) {
  if (!pluginApi) throw new Error('站点未配置后台域名（NUXT_ADMIN_ORIGIN）')
  const query = new URLSearchParams({ action, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) })
  if (token) query.set('user_token', token)
  const result = await $fetch<{ code: number; msg: string; data: T }>(`${pluginApi}?${query.toString()}`, {
    headers: { accept: 'application/json' }
  })
  if (Number(result.code) !== 200) throw new Error(result.msg || '插件请求失败')
  return result.data
}

const pendingAction = String(route.query.action || '')
if (pendingAction === 'buy' || pendingAction === 'equip' || pendingAction === 'unequip') {
  if (!token) {
    await navigateTo(`/login?redirect=${encodeURIComponent('/plugins/lb_title')}`)
  } else {
    try {
      if (pendingAction === 'unequip') {
        await callPlugin('equip', { id: 0 })
        actionMessage.value = '已摘下头衔'
      } else {
        await callPlugin(pendingAction, { id: Number(route.query.id || 0) })
        actionMessage.value = pendingAction === 'buy' ? '购买成功，已自动佩戴' : '佩戴成功'
      }
    } catch (error) {
      actionError.value = error instanceof Error ? error.message : '操作失败'
    }
    await navigateTo(`/plugins/lb_title?tab=${tab.value}`)
  }
}

const { data, pending, error } = await useAsyncData(
  () => `lb-title-${tab.value}`,
  () => {
    if (tab.value === 'mine' && !token) {
      return Promise.resolve<PluginTitlePayload>({ items: [], current: null, assets: 0, uid: 0, owned_ids: [], currency: '金币' })
    }
    return callPlugin<PluginTitlePayload>(tab.value === 'mine' ? 'my_titles' : 'store_list')
  },
  { server: true, lazy: false }
)

const payload = computed(() => data.value || { items: [], current: null, assets: 0, uid: 0, owned_ids: [], currency: '金币' } as PluginTitlePayload)
const loginRequired = computed(() => tab.value === 'mine' && !payload.value.uid)

useHead({ title: '头衔 · ViceTable' })

function badgeStyle(item: PluginTitleItem) {
  return {
    background: item.bg_color || '#334155',
    color: item.text_color || '#ffffff',
    border: item.border_color ? `1px solid ${item.border_color}` : 'none'
  }
}

function priceText(item: PluginTitleItem) {
  return item.price > 0 ? `${item.price} 金币` : '免费'
}

function durationText(item: PluginTitleItem) {
  return item.duration > 0 ? `${item.duration} 天` : '永久'
}

function confirmBuy(item: PluginTitleItem, event: Event) {
  if (import.meta.client && !window.confirm(`花 ${item.price} 金币购买「${item.name}」？`)) {
    event.preventDefault()
  }
}
</script>

<template>
  <main class="lb-page">
    <section class="lb-hero">
      <div class="lb-hero__glow" aria-hidden="true" />
      <div class="lb-hero__inner">
        <div class="lb-hero__copy">
          <p class="lb-eyebrow">VICETABLE / TITLES</p>
          <h1>头衔商店</h1>
          <p class="lb-lead">用站点金币挑一个名字后面的标记。购买后立即佩戴，并在已接入头衔展示的页面同步显示。</p>
          <div class="lb-hero__actions">
            <a class="lb-btn lb-btn--primary" href="#titles">查看全部头衔</a>
            <a class="lb-btn lb-btn--ghost" href="/plugins/lb_title?tab=mine">我的头衔</a>
          </div>
        </div>
        <div class="lb-wallet">
          <span class="lb-wallet__label">我的金币</span>
          <strong>{{ payload.assets.toLocaleString() }}</strong>
          <span class="lb-wallet__hint">{{ payload.current ? '当前佩戴：' + payload.current.name : '还没有佩戴头衔' }}</span>
        </div>
      </div>
    </section>

    <div class="lb-shell">
      <div v-if="actionMessage" class="lb-notice lb-notice--ok">{{ actionMessage }}</div>
      <div v-if="actionError" class="lb-notice lb-notice--error">{{ actionError }}</div>
      <div v-if="error" class="lb-notice lb-notice--error">{{ error.message }}</div>

      <nav class="lb-tabs" aria-label="头衔分类">
        <a :class="['lb-tab', { 'is-active': tab === 'store' }]" href="/plugins/lb_title?tab=store">头衔商店</a>
        <a :class="['lb-tab', { 'is-active': tab === 'mine' }]" href="/plugins/lb_title?tab=mine">我的头衔</a>
        <span class="lb-count">{{ payload.items.length }} 个头衔</span>
      </nav>

      <div v-if="pending" class="lb-state">正在读取头衔...</div>
      <div v-else-if="loginRequired" class="lb-state lb-state--login">
        <p>登录后才能查看自己的头衔。</p>
        <a class="lb-btn lb-btn--primary" :href="`/login?redirect=${encodeURIComponent('/plugins/lb_title?tab=mine')}`">去登录</a>
      </div>
      <div v-else-if="!payload.items.length" class="lb-state">
        {{ tab === 'mine' ? '你还没有头衔，去商店挑一个吧。' : '头衔商店还没有上架内容。' }}
      </div>

      <section v-else id="titles" class="lb-grid">
        <article v-for="item in payload.items" :key="item.id" :class="['lb-card', { 'is-equipped': item.equipped }]">
          <div class="lb-card__top">
            <span class="lb-badge" :style="badgeStyle(item)">
              <img v-if="item.icon" :src="item.icon" alt="" loading="lazy">
              <span>{{ item.name }}</span>
            </span>
            <span v-if="item.equipped" class="lb-status">佩戴中</span>
            <span v-else-if="item.owned" class="lb-status lb-status--muted">已拥有</span>
          </div>
          <p class="lb-desc">{{ item.description || '给名字加一点分量。' }}</p>
          <div class="lb-card__meta">
            <span>{{ priceText(item) }}</span>
            <span class="lb-dot">·</span>
            <span>{{ durationText(item) }}</span>
          </div>
          <div class="lb-card__actions">
            <form v-if="item.equipped" method="get" action="/plugins/lb_title">
              <input type="hidden" name="tab" value="store">
              <input type="hidden" name="action" value="unequip">
              <button class="lb-btn lb-btn--ghost lb-btn--sm" type="submit">摘下</button>
            </form>
            <form v-else-if="item.owned" method="get" action="/plugins/lb_title">
              <input type="hidden" name="tab" :value="tab">
              <input type="hidden" name="action" value="equip">
              <input type="hidden" name="id" :value="item.id">
              <button class="lb-btn lb-btn--primary lb-btn--sm" type="submit">佩戴</button>
            </form>
            <form v-else method="get" action="/plugins/lb_title" @submit="confirmBuy(item, $event)">
              <input type="hidden" name="tab" :value="tab">
              <input type="hidden" name="action" value="buy">
              <input type="hidden" name="id" :value="item.id">
              <button class="lb-btn lb-btn--primary lb-btn--sm" type="submit" :disabled="!payload.uid || payload.assets < item.price">
                {{ !payload.uid ? '登录后购买' : payload.assets < item.price ? '金币不足' : '购买' }}
              </button>
            </form>
            <a v-if="!payload.uid" class="lb-login-link" :href="`/login?redirect=${encodeURIComponent('/plugins/lb_title')}`">登录</a>
          </div>
        </article>
      </section>

      <p class="lb-footnote">
        头衔由 <code>lb_title</code> 插件提供。购买会扣除站点金币；后台发放的头衔不扣金币。
        <a class="lb-refresh" :href="`/plugins/lb_title?tab=${tab}`">刷新</a>
      </p>
    </div>
  </main>
</template>

<style scoped>
.lb-page{min-height:70vh;background:var(--bg,#f6f7f9);color:var(--text,#1f2328);}
.lb-hero{position:relative;overflow:hidden;border-bottom:1px solid var(--line,#e5e8ec);background:linear-gradient(135deg,#0f172a 0%,#1d4ed8 55%,#7c3aed 100%);color:#fff;}
.lb-hero__glow{position:absolute;inset:-30% -10% auto auto;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 65%);filter:blur(10px);}
.lb-hero__inner{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:2rem;align-items:end;max-width:76rem;margin:0 auto;padding:3.2rem 2rem 2.6rem;}
.lb-eyebrow{margin:0 0 .7rem;font-size:.75rem;letter-spacing:.18em;opacity:.72;font-weight:600;}
.lb-hero h1{margin:0;font-size:clamp(2rem,5vw,3.6rem);letter-spacing:-.045em;line-height:1.05;}
.lb-lead{max-width:34rem;margin:1rem 0 0;color:rgba(255,255,255,.82);line-height:1.8;font-size:.95rem;}
.lb-hero__actions{display:flex;gap:.7rem;margin-top:1.5rem;flex-wrap:wrap;}
.lb-wallet{display:flex;flex-direction:column;gap:.35rem;padding:1.2rem 1.35rem;border:1px solid rgba(255,255,255,.22);border-radius:16px;background:rgba(255,255,255,.1);backdrop-filter:blur(10px);}
.lb-wallet__label{font-size:.72rem;letter-spacing:.1em;opacity:.7;}
.lb-wallet strong{font-size:2rem;line-height:1.1;}
.lb-wallet__hint{font-size:.78rem;color:rgba(255,255,255,.72);line-height:1.5;}
.lb-shell{max-width:76rem;margin:0 auto;padding:2.2rem 2rem 4rem;}
.lb-notice{margin:0 0 1rem;padding:.8rem 1rem;border-radius:10px;font-size:.88rem;}
.lb-notice--ok{background:#e9f8ef;color:#166534;border:1px solid #bbf7d0;}
.lb-notice--error{background:#fef2f2;color:#991b1b;border:1px solid #fecaca;}
.lb-tabs{display:flex;align-items:center;gap:.4rem;border-bottom:1px solid var(--line,#e5e8ec);margin-bottom:1.4rem;}
.lb-tab{padding:.8rem 1rem;color:var(--muted,#667085);font-size:.9rem;font-weight:600;border-bottom:2px solid transparent;text-decoration:none;}
.lb-tab.is-active{color:var(--text,#1f2328);border-color:#2563eb;}
.lb-count{margin-left:auto;color:var(--muted,#667085);font-size:.8rem;}
.lb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem;}
.lb-card{padding:1.15rem;border:1px solid var(--line,#e5e8ec);border-radius:14px;background:var(--card,#fff);transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease;}
.lb-card:hover{transform:translateY(-2px);box-shadow:0 12px 26px rgba(15,23,42,.07);}
.lb-card.is-equipped{border-color:#93c5fd;box-shadow:0 0 0 3px rgba(37,99,235,.1);}
.lb-card__top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-height:32px;}
.lb-badge{display:inline-flex;align-items:center;gap:.35rem;max-width:100%;padding:.28rem .75rem;border-radius:999px;font-size:.8rem;font-weight:700;line-height:1.5;}
.lb-badge img{width:16px;height:16px;border-radius:4px;object-fit:cover;}
.lb-status{flex-shrink:0;padding:.18rem .5rem;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:.7rem;font-weight:600;}
.lb-status--muted{background:#f1f5f9;color:#64748b;}
.lb-desc{margin:.8rem 0 0;min-height:2.8em;color:var(--muted,#667085);font-size:.84rem;line-height:1.65;}
.lb-card__meta{margin-top:.8rem;color:var(--muted,#667085);font-size:.78rem;}
.lb-dot{margin:0 .45rem;}
.lb-card__actions{display:flex;align-items:center;justify-content:flex-end;gap:.5rem;margin-top:1rem;flex-wrap:wrap;}
.lb-card__actions form{margin:0;}
.lb-btn{display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:9px;padding:.62rem 1rem;font-size:.84rem;font-weight:600;line-height:1.2;text-decoration:none;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease;}
.lb-btn--primary{background:#2563eb;color:#fff;}
.lb-btn--primary:hover{background:#1d4ed8;}
.lb-btn--ghost{border-color:rgba(255,255,255,.36);color:#fff;background:transparent;}
.lb-btn--ghost:hover{background:rgba(255,255,255,.12);}
.lb-card .lb-btn--ghost{border-color:var(--line,#d7dde5);color:var(--text,#1f2328);}
.lb-card .lb-btn--ghost:hover{background:#f8fafc;}
.lb-btn--sm{padding:.48rem .8rem;font-size:.78rem;}
.lb-btn:disabled{opacity:.5;cursor:not-allowed;}
.lb-login-link{color:#2563eb;font-size:.78rem;text-decoration:none;}
.lb-state{padding:5rem 1rem;text-align:center;color:var(--muted,#667085);border:1px dashed var(--line,#dfe4ea);border-radius:14px;background:var(--card,#fff);}
.lb-state--login p{margin:0 0 1rem;}
.lb-footnote{margin:1.6rem 0 0;color:var(--muted,#667085);font-size:.78rem;line-height:1.7;}
.lb-footnote code{padding:.1rem .3rem;border-radius:4px;background:#eef2f7;color:#334155;}
.lb-refresh{margin-left:.4rem;border:0;background:transparent;color:#2563eb;cursor:pointer;font-size:inherit;}
@media(max-width:720px){.lb-hero__inner{grid-template-columns:1fr;padding:2.4rem 1.15rem 2rem;}.lb-wallet{width:100%;}.lb-shell{padding:1.5rem 1.15rem 3rem;}.lb-grid{grid-template-columns:1fr;}.lb-count{display:none;}}
</style>
