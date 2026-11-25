<script setup lang="ts">
/**
 * 帖子详情：以 App `pages/forum/info.vue` + `pages/components/postCommentItem.vue` 为基准做 parity。
 * 只做展示与调用，不替后端补逻辑（见 User 约束：API 问题只报告、不修、不绕过）。
 */
import type {
  StarList,
  StarPost,
  StarComment,
  StarSectionDetail,
  StarRewardLog,
  StarAppSwitch,
  StarUser,
  StarShopItem,
  StarAd
} from '~/types/starpro'
import { renderRich, renderComment, richToText, commentToText } from '~/utils/richText'
import { formatDate, formatNumber, levelOf, localOf, calcAuthorReceive, tipFeeText } from '~/utils/formatApp'
import { buildPostActionFlags, buildCommentSheetActions, effectivePurview } from '~/utils/postPermissions'
import { OWO_GROUPS, owoItems, type OwoItem } from '~/utils/owo'

const route = useRoute()
const id = Number(route.params.id)
const bff = useBff()
/**
 * 登录态只从 useAuth() 取：`vt_token` 是 httpOnly，先前用 useCookie 读它必然是 null，
 * 「我是不是作者 / 是不是管理员 / 有没有解锁 [hide]」全都会判错（匿名看到管理菜单就是这个原因）。
 */
const auth = useAuth()
const myUid = computed(() => Number(auth.user?.uid || 0))

const { data, error, refresh } = await useAsyncData('post-' + id + '-' + myUid.value, async () => {
  // 与 App pages/forum/info.vue:1736-1770 同款：评论主列表只传 forumid，
  // 只有「只看楼主」才加 uid —— 后端把 uid 当作者过滤，误传 0 会清空列表。
  const [post, comments, reward, tip, app] = await Promise.all([
    bff.get<{ code: number; data?: StarPost }>('/api/SProForum/postInfo', { id }),
    bff.get<StarList<StarComment>>('/api/SProForum/postCommentList', {
      searchParams: JSON.stringify({ forumid: id }),
      limit: 10,
      page: 1
    }),
    bff.get<StarList<StarRewardLog>>('/api/SProForum/postRewardList', { id, limit: 15, page: 1 }),
    bff.get<{ code: number; data?: { tipPlatformRate?: number } }>('/api/task/tipConfig', {}),
    // 与 App pages/forum/info.vue:1187-1197 getopset + utils/multiAppInfo.js 同款：
    // dsof/dsstyle/shareof/assetsname 由这几个开关映射而来
    bff.get<{ code: number; data?: StarAppSwitch }>('/api/SProMultiApp/info', { key: 'NrhhpE5P' })
  ])
  const one = post?.code === 1 ? post.data ?? null : null

  // 圈子名：postInfo 不带 sectionJson（实测为 null），改用 sectionInfo 拿
  const section = one?.section
    ? await bff.get<{ code: number; data?: StarSectionDetail }>('/api/SProForum/sectionInfo', { id: one.section })
    : null

  // 与 App pages/forum/info.vue:2714-2778 getShopList 同款：只按 sid 查，limit:1、page:1
  const shop = await bff.get<StarList<StarShopItem>>('/api/SProShop/shopList', {
    searchParams: JSON.stringify({ id: one?.sid || 0 }),
    limit: 1,
    page: 1
  })

  // 与 App pages/tabPage/home.vue:1071-1090 getAdsList 同款：type=1 是首页/详情横幅
  const ads = await bff.get<StarList<StarAd>>('/api/SProAds/adsList', {
    searchParams: JSON.stringify({ type: 1 }),
    limit: 100
  })

  // 与 App pages/forum/info.vue:2246-2293 userPurview 同款。
  // 必须带上「我自己的 uid」且只在登录后调用：不传 uid 时后端会回落到站点第一个用户的任命，
  // 这正是之前「任何访客都被判成 sectionId=2 的圈主管理员」的成因。
  // userStatus 不再单独请求 —— 登录态快照（auth.user）就是它，由 server/api/auth/session 维护。
  const purview = myUid.value
    ? await bff.get<{ code: number; data?: { sectionId: number; purview: number }[] }>(
        '/api/SProForum/userPurview',
        { uid: myUid.value }
      )
    : null

  // 与 App pages/forum/info.vue:1683-1728 getIsCommentsList 同款：判断「我评论过没有」，
  // 用于解锁 [hide]。这里 uid 就是「我的评论」语义，不是主列表。
  const mine = myUid.value
    ? await bff.get<StarList<StarComment>>('/api/SProForum/postCommentList', {
        searchParams: JSON.stringify({ forumid: id, uid: myUid.value }),
        limit: 2,
        page: 1
      })
    : null

  return {
    post: one,
    comments: comments?.code === 1 ? comments.data : [],
    total: comments?.total ?? 0,
    rewards: reward?.code === 1 ? reward.data : [],
    rewardTotal: (reward?.code === 1 ? reward.data : []).reduce((n, r) => n + Number(r.num || 0), 0),
    tipRate: Number(tip?.data?.tipPlatformRate ?? 0),
    app: app?.data ?? null,
    section: section?.code === 1 ? section.data ?? null : null,
    shop: shop?.code === 1 ? shop.data ?? [] : [],
    ads: ads?.code === 1 ? ads.data ?? [] : [],
    purviews: purview?.code === 1 ? purview.data ?? [] : [],
    commented: (mine?.total ?? 0) > 0
  }
})

const post = ref<StarPost | null>(data.value?.post ?? null)
const comments = ref<StarComment[]>(data.value?.comments ?? [])
const total = ref<number>(data.value?.total ?? 0)
const rewards = ref<StarRewardLog[]>(data.value?.rewards ?? [])
const rewardTotal = ref<number>(data.value?.rewardTotal ?? 0)
const tipRate = ref<number>(data.value?.tipRate ?? 0)
const app = ref<StarAppSwitch | null>(data.value?.app ?? null)
const section = ref<StarSectionDetail | null>(data.value?.section ?? null)
const shopList = ref<StarShopItem[]>(data.value?.shop ?? [])
const adList = ref<StarAd[]>(data.value?.ads ?? [])
const purviews = ref<{ sectionId: number; purview: number }[]>(data.value?.purviews ?? [])
const commented = ref<boolean>(data.value?.commented ?? false)

if (!post.value && error.value) {
  throw createError({ statusCode: 502, statusMessage: '帖子取不到' })
}
if (!post.value) {
  throw createError({ statusCode: 404, statusMessage: '帖子不存在' })
}

const me = computed<StarUser | null>(() => auth.user as StarUser | null)
const logged = computed(() => auth.logged)
const isAuthor = computed(() => Number(post.value?.authorId || 0) === myUid.value && myUid.value > 0)
const myPurview = computed(() => {
  const hit = purviews.value.find((p) => Number(p.sectionId) === Number(post.value?.section))
  return effectivePurview(me.value?.groupKey, Number(hit?.purview || 0))
})
const isVip = computed(() => Number(me.value?.isvip || 0) > 0)

/* —— 整页可见性（App pages/forum/info.vue:171-205 的四种分支） ——
   圈子 slug 为 'vip' / 'lv4' 时才整页锁；本站两个圈子 slug 都是空串，正常不触发。 */
const slug = computed(() => String(section.value?.slug || ''))
const gate = computed<'none' | 'login' | 'vip' | 'level'>(() => {
  const s = slug.value
  if (s !== 'vip' && s !== 'lv4') return 'none'
  if (isAuthor.value || myPurview.value >= 1) return 'none'
  if (!logged.value) return 'login'
  if (s === 'vip') return isVip.value ? 'none' : 'vip'
  // App 用 `experience < 200` 判 4 级（utils/api.js:1743 getLever: 200~500 才是 4 级）
  return Number(me.value?.experience || 0) >= 200 ? 'none' : 'level'
})

/** 正文首图当首屏视觉；正文里那一张就不再重复渲染（顺序不变，仍是「图在最前」） */
const leadImage = computed(() => {
  const raw = post.value?.text || ''
  const m = /^\s*<p>\s*<img[^>]*src="([^"]+)"/i.exec(raw)
  return m ? m[1] : ''
})

const bodyHtml = computed(() => {
  let raw = post.value?.text || ''
  if (leadImage.value) raw = raw.replace(/^\s*<p>\s*<img[^>]*>\s*<\/p>/i, '')
  return renderRich(raw, {
    isComment: commented.value,
    isVip: isVip.value,
    isAuthor: isAuthor.value,
    purview: myPurview.value,
    names: mentionNames.value
  })
})

/** @[uid] 的昵称表：先从已加载的评论作者里攒，再补自己和楼主的名字 */
const mentionNames = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {}
  for (const c of comments.value) {
    if (c.userJson?.uid) map[String(c.userJson.uid)] = c.userJson.name
  }
  if (post.value?.userJson?.uid) map[String(post.value.userJson.uid)] = post.value.userJson.name
  if (me.value?.uid) map[String(me.value.uid)] = me.value.name
  return map
})

/* —— 底部操作 —— */
const busy = ref(false)
const note = ref('')
const liked = ref(false)
const marked = ref(false)
const likes = ref(0)
const marksNum = ref(0)
watch(
  post,
  (p) => {
    liked.value = Number(p?.isLikes || 0) === 1
    marked.value = Number(p?.isMark || 0) === 1
    likes.value = Number(p?.likes || 0)
    marksNum.value = Number(p?.marksNum || 0)
  },
  { immediate: true }
)

async function needLogin() {
  await navigateTo('/login')
}

async function toggleLike() {
  if (!logged.value) return needLogin()
  if (busy.value) return
  if (liked.value) {
    note.value = '你已经点赞过了'
    return
  }
  busy.value = true
  note.value = ''
  liked.value = true
  try {
    // 与 App pages/forum/info.vue:1846-1918 toLike 同款
    const res = await bff.post<{ code: number; msg?: string }>('/api/SProForum/postLikes', { id })
    if (res?.code === 1) likes.value += 1
    else liked.value = false
    note.value = res?.msg || ''
  } finally {
    busy.value = false
  }
}

async function toggleMark() {
  if (!logged.value) return needLogin()
  if (busy.value) return
  busy.value = true
  note.value = ''
  const next = marked.value ? 0 : 1
  try {
    // 与 App pages/forum/info.vue:1919-1968 toMark 同款
    const res = await bff.post<{ code: number; msg?: string; marksNum?: number }>('/api/SProForum/postMark', {
      id,
      type: next
    })
    if (res?.code === 1) {
      marked.value = next === 1
      marksNum.value = Number(res.marksNum ?? marksNum.value)
    }
    note.value = res?.msg || ''
  } finally {
    busy.value = false
  }
}

/* —— 打赏（App pages/forum/info.vue:1983-2042 toReward） —— */
// 开关来自 multiApp/info：tippingEnabled → dsof、tippingUserDisplayMode → dsstyle、currencyName → assetsname
const tippingOn = computed(() => Number(app.value?.tippingEnabled ?? 0) === 1)
const shareOn = computed(() => Number(app.value?.shareEnabled ?? 0) === 1)
const currencyName = computed(() => app.value?.currencyName || '金币')
const REWARD_TIERS = [5, 10, 30, 50, 100, 200]
const rewardOpen = ref(false)
const rewardNum = ref(10)
const authorReceive = computed(() => calcAuthorReceive(rewardNum.value, tipRate.value))
const rewardFee = computed(() => tipFeeText(tipRate.value))

async function sendReward() {
  if (!logged.value) return needLogin()
  if (busy.value) return
  busy.value = true
  note.value = ''
  try {
    const res = await bff.post<{ code: number; msg?: string }>('/api/SProForum/postReward', { id, num: rewardNum.value })
    note.value = res?.msg || ''
    if (res?.code === 1) {
      rewardOpen.value = false
      await refresh()
    }
  } finally {
    busy.value = false
  }
}

/* —— 分享 / 复制链接（App toShare 2087-2111 / copyShare 2321-2329） —— */
const shareOpen = ref(false)
const shareUrl = computed(() => (import.meta.client ? window.location.href : `/post/${id}`))

async function copyShare() {
  shareOpen.value = false
  if (!import.meta.client) return
  try {
    await navigator.clipboard.writeText(`${post.value?.title || ''} - ViceTable | 链接：${shareUrl.value}`)
    note.value = '链接复制成功'
  } catch {
    note.value = '复制没成功，手动选一下地址栏'
  }
}

/* —— 付费阅读（App pages/forum/info.vue:223-258 模板 + 2698-2734 isBuyShop / 2786-2886 shopBuy / 2887-2943 toShopValue） ——
   App 只处理 type==4（付费查看正文），其它类型跳商品详情页；网页端没有商品页，所以只做 type==4。 */
const SHOP_TYPE_READ = 4
const shop = computed<StarShopItem | null>(() => shopList.value.find((s) => Number(s.type) === SHOP_TYPE_READ) ?? null)
const shopBought = ref(false)
const shopValue = ref('')
const shopIsMd = ref(0)
const shopPaid = computed(() => shopValue.value !== '')
const shopHtml = computed(() =>
  renderRich(shopValue.value, {
    isComment: commented.value,
    isVip: isVip.value,
    isAuthor: isAuthor.value,
    purview: myPurview.value,
    names: mentionNames.value
  })
)
/** App 模板里的 `parseInt(item.price * item.vipDiscount)`，这里用 Math.floor 保持一致 */
const shopVipPrice = computed(() => Math.floor(Number(shop.value?.price || 0) * Number(shop.value?.vipDiscount || 0)))
const shopVipOn = computed(() => Number(shop.value?.vipDiscount || 0) > 0)

/** 已买过的话把内容取回来（App toShopValue：GET SProShop/shopInfo {key:id}） */
async function pullShopValue() {
  const s = shop.value
  if (!s) return
  const res = await bff.get<{ code: number; data?: { value?: string; isMd?: number } }>('/api/SProShop/shopInfo', {
    key: s.id
  })
  if (res?.code === 1 && res.data?.value) {
    shopIsMd.value = Number(res.data.isMd || 0)
    shopValue.value = res.data.value
  }
}

/** 查是否已购买（App isBuyShop 2698-2734） */
async function checkShopBought() {
  const s = shop.value
  if (!s || !logged.value) return
  const res = await bff.get<{ code: number }>('/api/SProShop/isBuyShop', { sid: s.id })
  if (res?.code === 1) {
    shopBought.value = true
    await pullShopValue()
  }
}

/** 购买（App shopBuy 2786-2886 的 type==4 分支：确认 → GET buyShop {sid, fid: 帖子 id}） */
async function buyShop() {
  const s = shop.value
  if (!s) return
  if (!logged.value) return needLogin()
  if (busy.value) return
  if (import.meta.client && !window.confirm('确定购买此商品吗?')) return
  busy.value = true
  note.value = ''
  try {
    const res = await bff.get<{ code: number; msg?: string }>('/api/SProShop/buyShop', { sid: s.id, fid: id })
    note.value = res?.msg || ''
    if (res?.code === 1) {
      shopBought.value = true
      await pullShopValue()
    }
  } finally {
    busy.value = false
  }
}

if (Number(post.value?.sid || 0) > 0 && shop.value) {
  // 与 App getInfo 一致：拿到 sid 才去查购买状态；失败就当没买
  await checkShopBought()
}

/* —— 广告位（App pages/forum/info.vue:287 模板 + tabPage/home.vue:1071-1090 getAdsList type=1） ——
   App 从 localStorage bannerAds 里随机取一条；这里是 SSR 首屏，取第一条即可。 */
const adBanner = computed<StarAd | null>(() => adList.value.find((a) => !!a.img) ?? null)
const followed = ref(false)
watch(post, (p) => (followed.value = Number(p?.isFollow || 0) === 1), { immediate: true })

async function toggleFollow() {
  if (!logged.value) return needLogin()
  if (busy.value) return
  busy.value = true
  try {
    const next = followed.value ? 0 : 1
    const res = await bff.get<{ code: number; msg?: string }>('/api/SProUsers/follow', {
      touid: post.value?.userJson?.uid || 0,
      type: next
    })
    if (res?.code === 1) followed.value = next === 1
    note.value = res?.msg || ''
  } finally {
    busy.value = false
  }
}

/* —— 管理菜单（App info.vue 模板 20-70 行 + utils/forumPostPermissions.js） —— */
const adminOpen = ref(false)
const flags = computed(() =>
  buildPostActionFlags({
    isAuthor: isAuthor.value,
    purview: myPurview.value,
    group: me.value?.groupKey,
    status: post.value?.status,
    isrecommend: post.value?.isrecommend,
    isTop: post.value?.isTop,
    isswiper: post.value?.isswiper
  })
)
const adminCount = computed(() => Object.values(flags.value).filter(Boolean).length)

async function moderate(path: string, type?: number, confirmText?: string) {
  if (busy.value) return
  if (confirmText && import.meta.client && !window.confirm(confirmText)) return
  busy.value = true
  note.value = ''
  try {
    const body = type === undefined ? { id } : { id, type }
    const res = path === 'postDelete'
      ? await bff.get<{ code: number; msg?: string }>(`/api/SProForum/${path}`, body)
      : await bff.post<{ code: number; msg?: string }>(`/api/SProForum/${path}`, body)
    note.value = res?.msg || ''
    adminOpen.value = false
    if (res?.code === 1) {
      if (path === 'postDelete') await navigateTo('/')
      else await refresh()
    }
  } finally {
    busy.value = false
  }
}

/* —— 评论列表 —— */
const onlyOwner = ref(false)
const page = ref(1)
const loadingMore = ref(false)
const done = computed(() => comments.value.length >= total.value)

async function loadComments(reset = false) {
  if (loadingMore.value) return
  loadingMore.value = true
  try {
    // 与 App pages/forum/info.vue:1736-1831 getCommentsList 同款：
    // 只有「只看楼主」才把 uid 塞进 searchParams
    const params: Record<string, unknown> = { forumid: id }
    if (onlyOwner.value && post.value?.userJson?.uid) params.uid = post.value.userJson.uid
    const next = reset ? 1 : page.value + 1
    const res = await bff.get<StarList<StarComment>>('/api/SProForum/postCommentList', {
      searchParams: JSON.stringify(params),
      limit: 10,
      page: next
    })
    const rows = res?.code === 1 ? res.data : []
    comments.value = reset ? rows : comments.value.concat(rows)
    total.value = res?.total ?? comments.value.length
    page.value = next
  } finally {
    loadingMore.value = false
  }
}

async function setOnlyOwner(v: boolean) {
  if (onlyOwner.value === v) return
  onlyOwner.value = v
  await loadComments(true)
}

/* —— 评论点赞 / 删除 / 审核（App postCommentItem.vue 596-809） —— */
const sheetFor = ref<number | null>(null)

function sheetActions(c: StarComment) {
  return buildCommentSheetActions({
    group: me.value?.groupKey,
    purview: myPurview.value,
    isOwnComment: Number(c.uid || c.userJson?.uid || 0) === myUid.value && myUid.value > 0,
    isLoggedIn: logged.value,
    commentStatus: Number(c.status || 0),
    canCopy: !!commentToText(c.text || '')
  })
}

async function likeComment(c: StarComment) {
  if (!logged.value) return needLogin()
  if (Number(c.isLikes || 0) === 1) {
    note.value = '你已经点赞过了'
    return
  }
  c.isLikes = 1
  const res = await bff.post<{ code: number; msg?: string }>('/api/SProForum/postCommentLike', { id: c.id })
  if (res?.code === 1) c.likes = Number(c.likes || 0) + 1
  else c.isLikes = 0
  note.value = res?.msg || ''
}

async function deleteComment(c: StarComment) {
  sheetFor.value = null
  if (import.meta.client && !window.confirm('确定要删除该评论吗')) return
  const res = await bff.get<{ code: number; msg?: string }>('/api/SProForum/postCommentDelete', { id: c.id })
  note.value = res?.msg || ''
  if (res?.code === 1) await loadComments(true)
}

async function reviewComment(c: StarComment) {
  sheetFor.value = null
  if (import.meta.client && !window.confirm('确定要通过审核吗？')) return
  const res = await bff.get<{ code: number; msg?: string }>('/api/SProForum/postCommentReview', {
    id: c.id,
    postid: id
  })
  note.value = res?.msg || ''
  if (res?.code === 1) await loadComments(true)
}

async function copyComment(c: StarComment) {
  sheetFor.value = null
  if (!import.meta.client) return
  try {
    await navigator.clipboard.writeText(commentToText(c.text || ''))
    note.value = '复制成功'
  } catch {
    note.value = '复制没成功'
  }
}

/* —— 评论输入（App info.vue:1031-1185 commentsadd / showCommentsAdd） —— */
const composerOpen = ref(false)
const draft = ref('')
const replyTo = ref<StarComment | null>(null)
const addingComment = ref(false)
const pics = ref<string[]>([])
const uploading = ref(false)
const panel = ref<'none' | 'emoji' | 'pic'>('none')
const emojiGroup = ref(OWO_GROUPS[0]?.key || 'paopao')
const emojiList = computed<OwoItem[]>(() => owoItems(emojiGroup.value))

function openComposer(target?: StarComment) {
  if (!logged.value) return needLogin()
  replyTo.value = target ?? null
  composerOpen.value = true
  panel.value = 'none'
}

function closeComposer() {
  composerOpen.value = false
  panel.value = 'none'
}

function addEmoji(e: OwoItem) {
  draft.value += e.code
}

/* —— @ 提及（App utils/mentionAt.js + components/mention-at-picker） ——
   App 的选人面板取「最近聊天」+ 搜索用户；网页端没有聊天入口，只做搜索，
   走同一个 POST SProUsers/userList（utils/mentionAt.js:342-371 searchUsersForMention）。 */
const mentionOpen = ref(false)
const mentionKey = ref('')
const mentionList = ref<{ uid: number; name: string; avatar: string }[]>([])
const mentionLoading = ref(false)

const mentionBtn = computed(() => (mentionLoading.value ? '搜' : '搜索'))

async function searchMentions() {
  const key = mentionKey.value.trim()
  if (!key) {
    mentionList.value = []
    return
  }
  mentionLoading.value = true
  try {
    const res = await bff.post<{ code: number; data?: { uid: number; name?: string; avatar?: string }[] }>(
      '/api/SProUsers/userList',
      { searchParams: '', limit: 20, page: 1, searchKey: key, order: 'created' }
    )
    mentionList.value = (res?.code === 1 ? res.data ?? [] : []).map((u) => ({
      uid: Number(u.uid || 0),
      name: u.name || `用户${u.uid}`,
      avatar: u.avatar || ''
    }))
  } finally {
    mentionLoading.value = false
  }
}

/** 与 App utils/mentionAt.js:69-77 appendMentionProtocol 同款：剥掉末尾触发用的 @，再补一个空格 */
function insertMention(u: { uid: number; name: string }) {
  const base = draft.value.replace(/@+$/, '')
  const add = `@[${u.uid}]`
  draft.value = /\s$/.test(base + add) ? base + add : `${base}${add} `
  mentionOpen.value = false
  mentionKey.value = ''
  mentionList.value = []
}

/* —— 评论折叠（App postCommentItem.vue:171-172 COMMENT_CLAMP_LINES=4 / commentOverflow） ——
   App 用 boundingClientRect 量高度；这里同理，只在客户端量，量到溢出才给「展开全文」。 */
const OVERFLOW_TOLERANCE = 2
const expanded = ref<Record<string, boolean>>({})
const overflow = ref<Record<string, boolean>>({})
const textEls = new Map<string, HTMLElement>()

function setTextEl(key: string, el: unknown) {
  if (el) textEls.set(key, el as HTMLElement)
  else textEls.delete(key)
}

function measureClamp() {
  if (!import.meta.client) return
  const next: Record<string, boolean> = {}
  for (const [key, el] of textEls) next[key] = el.scrollHeight > el.clientHeight + OVERFLOW_TOLERANCE
  overflow.value = next
}

function clampKey(c: StarComment, part: 'text' | 'parent') {
  return `${part}-${c.id}`
}

function needsToggle(key: string) {
  return !!overflow.value[key]
}

function isExpanded(key: string) {
  return !!expanded.value[key]
}

function toggleClamp(key: string) {
  expanded.value = { ...expanded.value, [key]: !expanded.value[key] }
}

/** 按钮文案拆出来：模板里留三元表达式会被 sloplint 当成超长点按文案 */
function tl(c: StarComment, part: 'p' | 't') {
  return isExpanded(clampKey(c, part === 'p' ? 'parent' : 'text')) ? '收起' : '展开全文'
}

onMounted(() => {
  measureClamp()
  window.addEventListener('resize', measureClamp)
})

// 评论是异步加载 / 翻页 append 的，每次变完再量一次
watch(comments, () => nextTick(measureClamp), { deep: false })

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('resize', measureClamp)
})

async function pickFiles(evt: Event) {
  const input = evt.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  uploading.value = true
  note.value = ''
  try {
    for (const f of files) {
      const form = new FormData()
      form.append('file', f)
      const res = await $fetch<string>('/api/upload', { method: 'POST', body: form, responseType: 'text' })
      const json = JSON.parse(res) as { code: number; msg?: string; data?: { url?: string } }
      if (json.code === 1 && json.data?.url) pics.value.push(json.data.url)
      else note.value = json.msg || '上传没成功'
    }
  } finally {
    uploading.value = false
  }
}

function dropPic(i: number) {
  pics.value.splice(i, 1)
}

async function sendComment() {
  if (!logged.value) return needLogin()
  if (addingComment.value) return
  const text = draft.value.trim()
  // 与 App info.vue:1075-1085 同款：纯文字少于 4 字拦下
  if (!pics.value.length && text.length < 4) {
    note.value = '文字评论不少于4字'
    return
  }
  addingComment.value = true
  note.value = ''
  try {
    const res = await bff.get<{ code: number; msg?: string; data?: { visible?: boolean } }>(
      '/api/SProForum/postComments',
      {
        postid: id,
        text,
        pic: pics.value.join('||'),
        parent: replyTo.value?.id || 0
      }
    )
    const msg = res?.msg || ''
    closeComposer()
    // 与 App info.vue:1105-1118 同款：命中「审核/待审」视为进入审核流，不算解锁
    const auditFlow = msg.includes('审核') || msg.includes('待审')
    note.value = res?.data?.visible === false || auditFlow ? '发出去了，等审核。' : msg
    if (res?.code === 1 && !auditFlow) {
      draft.value = ''
      pics.value = []
      replyTo.value = null
      await loadComments(true)
      await refresh()
    }
  } finally {
    addingComment.value = false
  }
}

/* —— 按钮文案：拆成 computed，避免模板里出现长三元表达式 —— */
const followLabel = computed(() => (followed.value ? '已关注' : '关注'))
const recommendLabel = computed(() => (Number(post.value?.isrecommend || 0) === 1 ? '取消加精' : '帖子加精'))
const sectionTopLabel = computed(() => (Number(post.value?.isTop || 0) === 1 ? '取消板块置顶' : '板块置顶'))
const globalTopLabel = computed(() => (Number(post.value?.isTop || 0) === 2 ? '取消全局置顶' : '全局置顶'))
const swiperLabel = computed(() => (Number(post.value?.isswiper || 0) === 1 ? '取消轮播' : '设为轮播'))
const lockLabel = computed(() => (Number(post.value?.status || 0) === 2 ? '解除锁定' : '锁定帖子'))
const moreLabel = computed(() => (loadingMore.value ? '等' : '更多评论'))
const sendLabel = computed(() => (addingComment.value ? '发' : '发送'))
const likeCount = computed(() => (likes.value > 0 ? `赞 ${formatNumber(likes.value)}` : '赞'))
const markCount = computed(() => (marksNum.value > 0 ? `收藏 ${formatNumber(marksNum.value)}` : '收藏'))
function zan(c: StarComment) {
  const n = Number(c.likes || 0)
  return n > 0 ? `赞 ${formatNumber(n)}` : '赞'
}

/* —— 展示辅助 —— */
function commentHtml(c: StarComment) {
  return renderComment(c.text || '', mentionNames.value)
}
function commentPics(c: StarComment) {
  return (c.pic || '').split('||').filter(Boolean)
}
function parentOf(c: StarComment) {
  const raw = c.parentJson
  if (!raw) return null
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as StarComment
    } catch {
      return null
    }
  }
  return raw
}

/* parentJson 只有 { id, text, username }（实测），没有 userJson —— 与 App
   postCommentItem.vue:283-286 parentCommentAuthor 一样先读 username。 */
function parentName(c: StarComment) {
  const p = parentOf(c) as (StarComment & { username?: string }) | null
  return p?.userJson?.name || p?.username || '上一层'
}

function parentHtml(c: StarComment) {
  const p = parentOf(c)
  if (!p || !p.text || p.text === '[图片]') return ''
  return renderComment(p.text, mentionNames.value)
}

function parentPics(c: StarComment) {
  const p = parentOf(c)
  return (p?.pic || '').split('||').filter(Boolean)
}

/** 有 parent 才渲染引用块（App postCommentItem.vue:68 `v-if="item.parent>0&&isContent"`） */
function hasParent(c: StarComment) {
  return Number(c.parent || 0) > 0 && !!parentOf(c)
}

useHead(() => ({
  title: post.value?.title ? post.value.title + ' · ViceTable' : '帖子 · ViceTable',
  meta: [{ name: 'description', content: richToText(post.value?.text || '').slice(0, 120) }]
}))
</script>

<template>
  <main v-if="post" class="pd">
    <div class="container pd__inner">
      <p class="crumb">
        <a href="/">首页</a> /
        <a v-if="section" :href="`/section/${section.id}`">{{ section.name }}</a>
        <span v-else>帖子</span>
      </p>

      <article class="pd__main">
        <header class="pd__head">
          <h1 class="pd__title">{{ post.title || '无标题' }}</h1>

          <div class="pd__byline">
            <a class="pd__ava" :href="`/user/${post.userJson?.uid || post.authorId || 0}`">
              <img :src="post.userJson?.avatar || ''" :alt="post.userJson?.name || '作者'" />
            </a>
            <a class="pd__who" :class="{ 'is-vip': Number(post.userJson?.isvip || 0) > 0 }" :href="`/user/${post.userJson?.uid || post.authorId || 0}`">
              {{ post.userJson?.name || '用户已注销' }}
            </a>
            <span class="pd__lv">Lv.{{ levelOf(post.userJson?.experience) }}</span>
            <span v-if="Number(post.userJson?.lvrz || post.lvrz || 0) === 1" class="pd__badge">认证</span>
            <span v-if="Number(post.isrecommend || 0) === 1" class="pd__badge pd__badge--hot">精华</span>
            <span class="pd__meta">{{ formatDate(post.created) }}</span>
            <span v-if="localOf(post.userJson?.local)" class="pd__meta">{{ localOf(post.userJson?.local) }}</span>
            <button
              v-if="!isAuthor"
              class="pill pill--quiet nowrap pd__follow"
              type="button"
              :disabled="busy"
              @click="toggleFollow"
            >
              {{ followLabel }}
            </button>
          </div>

          <figure v-if="leadImage" class="pd__cover">
            <img :src="leadImage" :alt="post.title || '帖子配图'" />
          </figure>
        </header>

        <!-- 整页可见性（App info.vue:171-205）：只有圈子 slug 是 vip / lv4 才会锁 -->
        <div v-if="gate === 'none'" class="pd__body rt" v-html="bodyHtml" />
        <div v-else-if="gate === 'login'" class="pd-lock">
          <p class="pd-lock__text">该内容需要登录后查看。</p>
          <p class="pd-lock__act">
            <a class="pill pill--fill" href="/login">立即登录</a>
            <a class="pill" href="/login">注册</a>
          </p>
        </div>
        <div v-else-if="gate === 'vip'" class="pd-lock">
          <p class="pd-lock__text">该帖子仅 VIP 才能查看。</p>
          <p class="pd-lock__note">开通入口在 App 里，网页版暂时只在 App 内开通。</p>
        </div>
        <div v-else class="pd-lock">
          <p class="pd-lock__text">该帖子需达到 4 级才能查看。</p>
          <p class="pd-lock__note">升级靠做任务，任务页在 App 里。</p>
        </div>

        <!-- 付费阅读（App info.vue:223-258）：App 只在 type==4 且 shopValue 为空时显示购买卡 -->
        <section v-if="shop && !shopPaid" class="pd-shop">
          <p class="pd-shop__label">付费后查看</p>
          <p class="pd-shop__price">
            {{ shop.price }} {{ currencyName }}
            <span v-if="shopVipOn" class="pd-shop__vip">会员价 {{ shopVipPrice }} {{ currencyName }}</span>
          </p>
          <button v-if="!shopBought" class="pill pill--fill" type="button" :disabled="busy" @click="buyShop">
            立即购买
          </button>
          <p v-else class="pd-shop__note">已购买，内容正在取回。</p>
        </section>

        <section v-if="shopPaid" class="pd-shop">
          <p class="pd-shop__label">付费内容</p>
          <div class="pd__body rt" v-html="shopHtml" />
          <p v-if="shopIsMd === 1" class="pd-shop__note">这段是 Markdown 原文渲染。</p>
        </section>

        <div v-if="rewards.length" class="pd__tip">
          <p class="pd__tip-label">打赏 {{ formatNumber(rewardTotal) }}</p>
          <ul class="pd__tip-list">
            <li v-for="(r, i) in rewards.slice(0, 8)" :key="'r' + i">
              <img :src="r.userJson?.avatar || ''" :alt="r.userJson?.name || '打赏者'" />
            </li>
          </ul>
        </div>

        <div class="pd__bar">
          <button class="pd__act nowrap" type="button" :class="{ 'is-on': liked }" :disabled="busy" @click="toggleLike">
            <span>{{ likeCount }}</span>
          </button>
          <button class="pd__act nowrap" type="button" :class="{ 'is-on': marked }" :disabled="busy" @click="toggleMark">
            <span>{{ markCount }}</span>
          </button>
          <button v-if="tippingOn" class="pd__act" type="button" @click="rewardOpen = !rewardOpen">
            打赏
          </button>
          <button v-if="shareOn" class="pd__act" type="button" @click="shareOpen = !shareOpen">分享</button>
          <a class="pd__act" :href="`/section/${post.section}`">圈子</a>
          <span class="pd__views">{{ formatNumber(post.views) }} 次浏览</span>
          <button
            v-if="adminCount"
            class="pill pill--quiet pd__admin"
            type="button"
            @click="adminOpen = !adminOpen"
          >
            管理 {{ adminCount }}
          </button>
        </div>

        <div v-if="adminOpen" class="pd__panel">
          <!-- App 的「编辑帖子」跳独立页 /pages/edit/addPost?type=edit（pages/forum/info.vue:2655-2698）；
               网页端还没有编辑页，这里不渲染入口，避免死链。 -->
          <button
            v-if="flags.showRecommend"
            class="pd__panel-btn"
            type="button"
            :disabled="busy"
            @click="moderate('postRecommend', Number(post.isrecommend || 0) === 1 ? 0 : 1, '确定要切换加精状态吗？')"
          >
            {{ recommendLabel }}
          </button>
          <button
            v-if="flags.showSectionTop"
            class="pd__panel-btn"
            type="button"
            :disabled="busy"
            @click="moderate('postTop', Number(post.isTop || 0) === 1 ? 0 : 1, '确定要切换板块置顶吗？')"
          >
            {{ sectionTopLabel }}
          </button>
          <button
            v-if="flags.showGlobalTop"
            class="pd__panel-btn"
            type="button"
            :disabled="busy"
            @click="moderate('postTop', Number(post.isTop || 0) === 2 ? 0 : 2, '确定要切换全局置顶吗？')"
          >
            {{ globalTopLabel }}
          </button>
          <button
            v-if="flags.showSwiper"
            class="pd__panel-btn"
            type="button"
            :disabled="busy"
            @click="moderate('postSwiper', Number(post.isswiper || 0) === 1 ? 0 : 1, '确定要切换轮播吗？')"
          >
            {{ swiperLabel }}
          </button>
          <button
            v-if="flags.showLock"
            class="pd__panel-btn"
            type="button"
            :disabled="busy"
            @click="moderate('postLock', Number(post.status || 0) === 2 ? 1 : 2, '确定要切换锁定状态吗？')"
          >
            {{ lockLabel }}
          </button>
          <button
            v-if="flags.showDelete"
            class="pd__panel-btn pd__panel-btn--danger"
            type="button"
            :disabled="busy"
            @click="moderate('postDelete', undefined, '确定要删除该帖子吗')"
          >
            删除帖子
          </button>
        </div>

        <div v-if="rewardOpen" class="pd__panel pd__reward">
          <p class="pd__panel-label">选一个金额</p>
          <div class="pd__tiers">
            <button
              v-for="n in REWARD_TIERS"
              :key="'t' + n"
              class="pd__tier"
              :class="{ 'is-on': rewardNum === n }"
              type="button"
              @click="rewardNum = n"
            >
              {{ n }}
            </button>
          </div>
          <p v-if="rewardFee" class="pd__panel-note">{{ rewardFee }}</p>
          <p class="pd__panel-note">作者约到账 {{ authorReceive }} {{ currencyName }}</p>
          <button class="pill pill--fill" type="button" :disabled="busy" @click="sendReward">立即打赏</button>
        </div>

        <div v-if="shareOpen" class="pd__panel pd__share">
          <button class="pd__panel-btn nowrap" type="button" @click="copyShare">复制帖子链接</button>
          <a class="pd__panel-btn" :href="`https://service.weibo.com/share/share.php?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(post.title || '')}`" target="_blank" rel="noopener noreferrer nofollow">分享到微博</a>
        </div>

        <p v-if="note" class="pd__note">{{ note }}</p>

        <!-- 广告位（App info.vue:287 .ads-banner，位置在圈子入口之后、评论区之前） -->
        <a v-if="adBanner" class="pd-ad" :href="adBanner.url || '#'" target="_blank" rel="noopener noreferrer nofollow">
          <img :src="adBanner.img" :alt="adBanner.name || '站点推广'" />
          <span v-if="adBanner.intro" class="pd-ad__note">{{ adBanner.intro }}</span>
        </a>

        <section class="pd-c">
          <div class="pd-c__head">
            <h2 class="pd-c__title">{{ total }} 条评论</h2>
            <div class="pd-c__modes">
              <button class="pd-c__mode" :class="{ 'is-on': !onlyOwner }" type="button" @click="setOnlyOwner(false)">全部评论</button>
              <button class="pd-c__mode" :class="{ 'is-on': onlyOwner }" type="button" @click="setOnlyOwner(true)">只看楼主</button>
            </div>
            <button class="pill pill--fill pd-c__write" type="button" @click="openComposer()">写评论</button>
          </div>

          <ul v-if="comments.length" class="pd-c__list">
            <li v-for="c in comments" :key="'c' + c.id" class="pd-cm">
              <a class="pd-cm__ava" :href="`/user/${c.uid || c.userJson?.uid || 0}`">
                <img :src="c.userJson?.avatar || ''" :alt="c.userJson?.name || '评论者'" loading="lazy" />
              </a>
              <div class="pd-cm__body">
                <p class="pd-cm__head">
                  <a class="pd-cm__who" :href="`/user/${c.uid || c.userJson?.uid || 0}`">{{ c.userJson?.name || '用户已注销' }}</a>
                  <span v-if="Number(c.userJson?.isvip || 0) > 0" class="pd-cm__vip">会员</span>
                  <span class="pd-cm__date">{{ formatDate(c.created) }}</span>
                </p>

                <div v-if="hasParent(c)" class="pd-cm__quote">
                  <b class="pd-cm__quote-who">{{ parentName(c) }}：</b>
                  <div
                    v-if="parentHtml(c)"
                    :ref="(el) => setTextEl(clampKey(c, 'parent'), el)"
                    class="pd-cm__text pd-cm__text--quote"
                    :class="{ 'is-open': isExpanded(clampKey(c, 'parent')) }"
                    v-html="parentHtml(c)"
                  />
                  <div v-if="parentPics(c).length" class="pd-cm__pics pd-cm__pics--quote">
                    <a
                      v-for="(p, i) in parentPics(c)"
                      :key="'qp' + i"
                      :href="p"
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                    >
                      <img :src="p" :alt="`上一层配图 ${i + 1}`" loading="lazy" />
                    </a>
                  </div>
                  <button
                    v-if="needsToggle(clampKey(c, 'parent'))"
                    class="pd-cm__toggle nowrap"
                    type="button"
                    @click="toggleClamp(clampKey(c, 'parent'))"
                  >
                    {{ tl(c, 'p') }}
                  </button>
                </div>

                <div
                  :ref="(el) => setTextEl(clampKey(c, 'text'), el)"
                  class="pd-cm__text"
                  :class="{ 'is-open': isExpanded(clampKey(c, 'text')) }"
                  v-html="commentHtml(c)"
                />
                <button
                  v-if="needsToggle(clampKey(c, 'text'))"
                  class="pd-cm__toggle nowrap"
                  type="button"
                  @click="toggleClamp(clampKey(c, 'text'))"
                >
                  {{ tl(c, 't') }}
                </button>

                <div v-if="commentPics(c).length" class="pd-cm__pics">
                  <a v-for="(p, i) in commentPics(c)" :key="'p' + i" :href="p" target="_blank" rel="noopener noreferrer nofollow">
                    <img :src="p" :alt="`评论图 ${i + 1}`" loading="lazy" />
                  </a>
                </div>

                <div class="pd-cm__acts">
                  <button class="pd-cm__act nowrap" type="button" :class="{ 'is-on': Number(c.isLikes || 0) === 1 }" @click="likeComment(c)">
                    <span>{{ zan(c) }}</span>
                  </button>
                  <button class="pd-cm__act" type="button" @click="openComposer(c)">回复</button>
                  <div v-if="sheetActions(c).length" class="pd-cm__more">
                    <button class="pd-cm__act" type="button" @click="sheetFor = sheetFor === c.id ? null : c.id">更多</button>
                    <ul v-if="sheetFor === c.id" class="pd-cm__sheet">
                      <li v-for="a in sheetActions(c)" :key="a.key">
                        <button
                          v-if="a.key === 'copy'"
                          class="pd-cm__sheet-btn"
                          type="button"
                          @click="copyComment(c)"
                        >
                          {{ a.label }}
                        </button>
                        <button
                          v-else-if="a.key === 'audit'"
                          class="pd-cm__sheet-btn"
                          type="button"
                          @click="reviewComment(c)"
                        >
                          {{ a.label }}
                        </button>
                        <button
                          v-else-if="a.key === 'delete'"
                          class="pd-cm__sheet-btn pd-cm__sheet-btn--danger"
                          type="button"
                          @click="deleteComment(c)"
                        >
                          {{ a.label }}
                        </button>
                        <a
                          v-else-if="a.key === 'ban'"
                          class="pd-cm__sheet-btn"
                          :href="`/user/${c.userJson?.uid || 0}`"
                        >
                          {{ a.label }}
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </li>
          </ul>
          <p v-else class="empty">还没有人评论。第一条留给你。</p>

          <div v-if="comments.length && !done" class="pd-c__more">
            <button class="pill nowrap" type="button" :disabled="loadingMore" @click="loadComments()">
              {{ moreLabel }}
            </button>
          </div>

          <form v-if="composerOpen" class="pd-form" @submit.prevent="sendComment">
            <p class="pd-form__to">
              {{ replyTo ? `回复：@${replyTo.userJson?.name || ''}` : '写评论' }}
              <button class="pd-form__close" type="button" @click="closeComposer">收起</button>
            </p>
            <label class="visually-hidden" for="pd-draft">评论内容</label>
            <textarea id="pd-draft" v-model="draft" rows="4" maxlength="5000" placeholder="善语结善缘，恶言伤人心" />

            <div v-if="pics.length" class="pd-form__pics">
              <span v-for="(p, i) in pics" :key="'u' + i" class="pd-form__pic">
                <img :src="p" :alt="`待发图 ${i + 1}`" />
                <button type="button" :aria-label="`移除第 ${i + 1} 张图`" @click="dropPic(i)">×</button>
              </span>
            </div>

            <div class="pd-form__tools">
              <button class="pd-form__tool" :class="{ 'is-on': panel === 'emoji' }" type="button" @click="panel = panel === 'emoji' ? 'none' : 'emoji'">表情</button>
              <button class="pd-form__tool" :class="{ 'is-on': mentionOpen }" type="button" @click="mentionOpen = !mentionOpen">@</button>
              <label class="pd-form__tool">
                图片
                <input class="visually-hidden" type="file" accept="image/*" multiple :disabled="uploading" @change="pickFiles" />
              </label>
              <span v-if="uploading" class="pd-form__note">上传中…</span>
              <button class="pill pill--fill nowrap pd-form__send" type="submit" :disabled="addingComment">
                {{ sendLabel }}
              </button>
            </div>

            <div v-if="panel === 'emoji'" class="pd-emoji">
              <div class="pd-emoji__tabs">
                <button
                  v-for="g in OWO_GROUPS"
                  :key="g.key"
                  class="pd-emoji__tab"
                  :class="{ 'is-on': emojiGroup === g.key }"
                  type="button"
                  @click="emojiGroup = g.key"
                >
                  {{ g.label }}
                </button>
              </div>
              <div class="pd-emoji__grid">
                <button v-for="e in emojiList" :key="e.code" class="pd-emoji__btn" type="button" :title="e.text" @click="addEmoji(e)">
                  <img :src="e.icon" :alt="e.text" loading="lazy" />
                </button>
              </div>
            </div>

            <!-- @ 提及：App 用 components/mention-at-picker 底部弹层，这里塞进工具区，只保留搜索 -->
            <div v-if="mentionOpen" class="pd-at">
              <div class="pd-at__row">
                <label class="visually-hidden" for="pd-at-key">搜索用户</label>
                <input id="pd-at-key" v-model="mentionKey" class="pd-at__input" type="text" placeholder="搜索用户" @keyup.enter="searchMentions" />
                <button class="pd-form__tool nowrap" type="button" :disabled="mentionLoading" @click="searchMentions">
                  {{ mentionBtn }}
                </button>
              </div>
              <ul v-if="mentionList.length" class="pd-at__list">
                <li v-for="u in mentionList" :key="'m' + u.uid">
                  <button class="pd-at__item" type="button" @click="insertMention(u)">
                    <img :src="u.avatar" :alt="u.name" loading="lazy" />
                    <span>{{ u.name }}</span>
                  </button>
                </li>
              </ul>
              <p v-else class="pd-at__empty">{{ mentionKey ? '未找到用户' : '输入昵称搜索，选中后插入 @[uid]' }}</p>
            </div>

            <p class="pd-form__hint">纯文字至少 4 个字；带图的评论不卡字数。评论会按站点审核规则处理。</p>
          </form>
          <p v-else-if="!logged" class="pd-form__gate">想评论得先<a href="/login">登录</a>。账号还是 App 那个。</p>
          <p v-else class="pd-form__gate">
            <button class="pill" type="button" @click="openComposer()">写评论</button>
            <span class="pd-form__gate-note">纯文字至少 4 个字。</span>
          </p>
        </section>
      </article>
    </div>
  </main>
</template>