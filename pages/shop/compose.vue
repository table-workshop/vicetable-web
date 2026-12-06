<template>
  <main class="pc-page">
    <PageCrumb :items="crumbs" />

    <header class="pc-hero">
      <div class="pc-hero__grid" aria-hidden="true" />
      <div class="pc-hero__copy">
        <p class="pc-hero__kicker">
          <AppIcon name="bag" :size="14" />
          {{ editing ? '商品管理' : '上架商品' }}
        </p>
        <h1>{{ editing ? '修改商品' : '发布商品' }}</h1>
        <p class="pc-hero__lead">
          {{ editing
            ? '改标题、封面、商品介绍和售卖方式，保存后商城会同步更新。'
            : '把商品信息、介绍和交付内容写清楚，发布后买家就能在商城看到。' }}
        </p>
      </div>
      <div class="pc-hero__acts">
        <NuxtLink class="pc-btn pc-btn--quiet" to="/me/shop">
          <AppIcon name="grid" :size="15" />我的店铺
        </NuxtLink>
        <NuxtLink v-if="editing" class="pc-btn pc-btn--quiet" :to="`/shop/${editing}`">
          <AppIcon name="eye" :size="15" />查看商品
        </NuxtLink>
      </div>
    </header>

    <p v-if="loadNote" class="pc-state">
      <AppIcon name="lock" :size="20" />
      <span>{{ loadNote }}</span>
      <NuxtLink class="pc-textlink" to="/me/shop">回我的店铺</NuxtLink>
    </p>

    <form v-else class="pc-layout" novalidate @submit.prevent="submit">
      <aside class="editor-toolrail" aria-label="商品内容工具">
        <div id="shop-toolbar" />
      </aside>

      <div class="pc-main">
        <section class="pc-card pc-titlecard">
          <div class="pc-card__head">
            <div>
              <p class="pc-kicker">商品名称</p>
              <h2>先让买家一眼看懂你卖什么</h2>
            </div>
            <span class="pc-count">{{ title.length }}/80</span>
          </div>
          <input
            v-model="title"
            class="pc-input pc-input--title"
            maxlength="80"
            placeholder="例如：GTA6 服务器开服配置与插件调试"
            aria-label="商品标题"
          />
          <p class="pc-hint">写清交付物、适用场景或服务器版本，比堆关键词更容易被选中。</p>

          <div class="pc-title-fields">
            <div class="pc-field">
              <span class="pc-label">商品大类</span>
              <AppSelect
                :model-value="sort"
                :options="parentOptions"
                placeholder="请选择大类"
                aria-label="商品大类"
                @update:model-value="value => sort = Number(value)"
              />
            </div>

            <div v-if="children.length" class="pc-field">
              <span class="pc-label">商品小类</span>
              <AppSelect
                :model-value="subtype"
                :options="childOptions"
                placeholder="请选择小类"
                aria-label="商品小类"
                @update:model-value="value => subtype = Number(value)"
              />
            </div>

            <label class="pc-field">
              <span class="pc-label">库存数量</span>
              <input v-model="num" class="pc-input" type="number" min="0" placeholder="留空表示不限" />
            </label>
          </div>
          <p v-if="!parents.length" class="pc-hint">
            {{ typesNote || '后台还没配置商品分类，配好之后这里才能选择。' }}
          </p>
        </section>

        <section class="pc-card pc-doc">
          <div class="pc-doc__head">
            <div class="pc-doc__title">
              <p class="pc-kicker">商品内容</p>
              <h2>{{ activeDoc === 'text' ? '商品介绍' : '付费内容' }}</h2>
            </div>
            <div class="pc-tabs" role="tablist" aria-label="编辑内容">
              <button
                type="button"
                class="pc-tab"
                :class="{ 'is-on': activeDoc === 'text' }"
                role="tab"
                :aria-selected="activeDoc === 'text'"
                @click="activeDoc = 'text'"
              >
                商品介绍
              </button>
              <button
                type="button"
                class="pc-tab"
                :class="{ 'is-on': activeDoc === 'paid' }"
                role="tab"
                :aria-selected="activeDoc === 'paid'"
                @click="activeDoc = 'paid'"
              >
                付费内容
                <span v-if="paidReady" class="pc-tab__dot" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div v-if="activeDoc === 'text'" class="pc-editor" role="tabpanel">
            <ComposePostEditor
              :initial="text"
              placeholder="介绍商品能做什么、包含哪些文件、怎么使用……支持图片、视频、附件和排版"
              :max-images="24"
              toolbar-side
              toolbar-target="#shop-toolbar"
              @update="text = $event"
              @note="docNote = $event"
            />
          </div>
          <div v-if="activeDoc === 'paid'" class="pc-editor" role="tabpanel">
            <ComposePostEditor
              :initial="paid"
              placeholder="买家付款后才能看到的内容，例如下载地址、授权码、安装说明……"
              :max-images="24"
              toolbar-side
              toolbar-target="#shop-toolbar"
              @update="paid = $event"
              @note="docNote = $event"
            />
          </div>

          <div class="pc-doc__foot">
            <p class="pc-hint">
              {{ activeDoc === 'text'
                ? '工具和发帖一致，可以插入图片、视频、附件和隐藏块；发布前建议自己读一遍。'
                : '只填介绍、不填价格就是免费商品；填了价格，这里必须放买家付款后才知道的交付内容。' }}
            </p>
            <p v-if="docNote" class="pc-doc__note">{{ docNote }}</p>
          </div>
        </section>
      </div>

      <aside class="pc-side">
        <section class="pc-card">
          <div class="pc-card__head">
            <div>
              <p class="pc-kicker">展示</p>
              <h2>商品封面</h2>
            </div>
          </div>

          <figure v-if="imgurl" class="pc-cover">
            <img :src="imgurl" alt="商品封面预览" loading="lazy" />
            <div class="pc-cover__acts">
              <label class="pc-cover__btn">
                更换
                <input type="file" accept="image/*" hidden :disabled="uploading" @change="onPick" />
              </label>
              <button class="pc-cover__btn pc-cover__btn--danger" type="button" @click="imgurl = ''">
                移除
              </button>
            </div>
          </figure>
          <label v-else class="pc-drop" :class="{ 'is-busy': uploading }">
            <input type="file" accept="image/*" hidden :disabled="uploading" @change="onPick" />
            <span class="pc-drop__icon"><AppIcon name="image" :size="23" /></span>
            <b>{{ uploading ? '上传中…' : '上传商品封面' }}</b>
            <span>建议 16:9，jpg / png / webp</span>
          </label>
          <p class="pc-hint">封面会出现在商城列表和商品详情顶部。</p>
        </section>

        <section class="pc-card">
          <div class="pc-card__head">
            <div>
              <p class="pc-kicker">售卖</p>
              <h2>价格与会员折扣</h2>
            </div>
          </div>

          <label class="pc-field">
            <span class="pc-label">售价</span>
            <span class="pc-money">
              <input v-model="price" class="pc-input" type="number" min="1" step="1" placeholder="留空表示免费" />
              <span>{{ currencyName }}</span>
            </span>
          </label>

          <div class="pc-field">
            <span class="pc-label">会员折扣</span>
            <AppSelect
              :model-value="discount"
              :options="discountOptions"
              aria-label="会员折扣"
              @update:model-value="value => discount = String(value)"
            />
          </div>

          <div class="pc-price-preview">
            <span>买家看到</span>
            <strong>{{ priceLabel }}</strong>
            <small v-if="price.trim() && discountLabel">{{ discountLabel }}</small>
          </div>
          <p class="pc-hint">售价留空就是免费商品；付费内容只在买家购买后展示。</p>
        </section>

        <section class="pc-card pc-publish">
          <div class="pc-card__head">
            <div>
              <p class="pc-kicker">发布</p>
              <h2>{{ editing ? '保存修改' : '上架商品' }}</h2>
            </div>
            <span class="pc-status">{{ editing ? '编辑中' : '草稿' }}</span>
          </div>

          <dl class="pc-summary">
            <div><dt>分类</dt><dd>{{ categoryLabel }}</dd></div>
            <div><dt>价格</dt><dd>{{ priceLabel }}</dd></div>
            <div><dt>封面</dt><dd>{{ imgurl ? '已上传' : '未上传' }}</dd></div>
          </dl>

          <p v-if="msg" class="pc-msg" role="alert">{{ msg }}</p>

          <button class="pc-btn pc-btn--primary pc-submit" type="submit" :disabled="busy || uploading">
            <AppIcon :name="editing ? 'check' : 'upload'" :size="17" />
            {{ submitLabel }}
          </button>
          <NuxtLink class="pc-cancel" to="/me/shop">取消，回我的店铺</NuxtLink>
        </section>
      </aside>
    </form>
  </main>
</template>

<script setup lang="ts">
/**
 * 发布 / 修改商品（`SProShop/addShop` / `editShop`）。
 *
 * 上游收 `params` JSON + `text` 正文；`value` 是买家付款后才看到的付费内容。
 * 商品介绍与付费内容都用站内 `ComposePostEditor`，和发帖共用完整工具与 HTML 协议，
 * 不再把富文本降级成纯文本，也不会因为旧商品带图片/隐藏块而禁止编辑。
 */
import { useShopTypes } from '~/composables/useShopTypes'

interface ShopDraft {
  id?: number
  uid?: number
  title?: string
  imgurl?: string
  num?: number | string
  sort?: number
  subtype?: number
  text?: string
  value?: string
  price?: number | string
  vipDiscount?: number | string
}

/** App `pages/edit/addshop.vue` 取分类用 100 条 */
const TYPE_LIMIT = 100
/** App `pages/edit/payText.vue` 的会员折扣档位 */
const DISCOUNTS = [
  { value: '0.0', label: 'VIP 免费' },
  { value: '0.1', label: '1 折' },
  { value: '0.2', label: '2 折' },
  { value: '0.3', label: '3 折' },
  { value: '0.4', label: '4 折' },
  { value: '0.5', label: '5 折' },
  { value: '0.6', label: '6 折' },
  { value: '0.7', label: '7 折' },
  { value: '0.8', label: '8 折' },
  { value: '0.9', label: '9 折' },
  { value: '1.0', label: '无折扣' }
] as const

definePageMeta({ middleware: 'auth', key: (route) => route.path })

const route = useRoute()
const bff = useBff()
const auth = useAuth()
const { currencyName } = useAppInfo()

const editing = Number(route.query.id || 0) || 0
const source = shopSource(route.query.from)

const types = useShopTypes()
await types.load(TYPE_LIMIT)
const parents = types.parents
const typesNote = types.note

const title = ref('')
const text = ref('')
const paid = ref('')
const imgurl = ref('')
const num = ref('')
const sort = ref(0)
const subtype = ref(0)
const price = ref('')
const discount = ref('1.0')
const activeDoc = ref<'text' | 'paid'>('text')
const docNote = ref('')
const loadNote = ref('')
const msg = ref('')
const busy = ref(false)
const uploading = ref(false)
const hadPaid = ref(false)

const crumbs = computed(() => {
  const trail = shopTrail(source)
  if (!editing) return [...trail, { label: '发布商品' }]
  return [
    ...trail,
    { label: title.value || '商品详情', to: shopPath(editing, '', source === 'me-shop' ? 'me-shop' : 'shop') },
    { label: '修改商品' }
  ]
})

const children = computed(() => (sort.value ? types.childrenOf(sort.value) : []))

const parentOptions = computed(() =>
  parents.value.map(row => ({ value: Number(row.id), label: row.name })),
)

const childOptions = computed(() =>
  children.value.map(row => ({ value: Number(row.id), label: row.name })),
)

const discountOptions = DISCOUNTS.map(row => ({ value: row.value, label: row.label }))

const submitLabel = computed(() => (busy.value ? '提交中…' : editing ? '保存修改' : '发布商品'))

const priceLabel = computed(() => {
  const text = String(price.value).trim()
  return text ? `${text} ${currencyName.value}` : '免费'
})

const discountLabel = computed(() => {
  const row = DISCOUNTS.find((item) => item.value === discount.value)
  if (!row || row.value === '1.0') return ''
  if (row.value === '0.0') return '会员免费'
  return `会员 ${row.label}`
})

const paidReady = computed(() => Boolean(paid.value.trim()) || Boolean(price.value.trim()))

const categoryLabel = computed(() => {
  const parent = parents.value.find((row) => Number(row.id) === Number(sort.value))
  const child = children.value.find((row) => Number(row.id) === Number(subtype.value))
  return [parent?.name, child?.name].filter(Boolean).join(' / ') || '未选择'
})

function emptyRich(html: string): boolean {
  const raw = String(html || '')
  const text = raw
    .replace(/<p>\s*<br\s*\/?>\s*<\/p>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/gi, '')
    .replace(/\u200b/g, '')
    .trim()
  return !text && !/<(img|video|audio|iframe|hr|figure|table)\b/i.test(raw)
}

/** 换大类时只在旧小类不属于新大类时回退，编辑旧商品不会被冲掉 */
watch(sort, () => {
  if (!children.value.some((row) => Number(row.id) === Number(subtype.value))) {
    subtype.value = children.value[0]?.id ?? 0
  }
})

if (editing) {
  const res = await bff.get<ShopDraft>('/SProShop/shopInfo', { key: editing })
  if (!res?.id) {
    loadNote.value = '这个商品没取回来，可能已经删了。'
  } else if (Number(res.uid) !== Number(auth.user?.uid)) {
    loadNote.value = '这不是你的商品。'
  } else {
    title.value = res.title || ''
    imgurl.value = res.imgurl || ''
    num.value = res.num === undefined || res.num === null ? '' : String(res.num)
    sort.value = Number(res.sort) || 0
    subtype.value = Number(res.subtype) || 0
    price.value = res.price === undefined || res.price === null ? '' : String(res.price)
    discount.value = String(res.vipDiscount ?? '1.0')
    text.value = String(res.text || '')
    paid.value = String(res.value || '')
    hadPaid.value = Boolean(paid.value) || Number(price.value) > 0
    if (hadPaid.value) activeDoc.value = 'paid'
  }
}

const uploader = useImageUpload()

async function onPick(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = true
  msg.value = ''
  try {
    const out = await uploader.upload(file, 'shop')
    if (out.error) {
      msg.value = out.error
      return
    }
    imgurl.value = out.url
  } finally {
    uploading.value = false
  }
}

useHead({ title: (editing ? '修改商品' : '发布商品') + ' · ViceTable' })

async function submit() {
  if (busy.value || uploading.value) return
  msg.value = ''
  docNote.value = ''

  if (!title.value.trim()) {
    msg.value = '给商品起个标题，买家才知道这是什么。'
    return
  }

  const bodyText = text.value.trim()
  if (emptyRich(bodyText)) {
    msg.value = '商品介绍不能为空，写点买家需要知道的内容。'
    activeDoc.value = 'text'
    return
  }

  if (!sort.value && !subtype.value) {
    msg.value = editing ? '请选择商品大类。' : '请选择商品分类。'
    return
  }

  const params: Record<string, unknown> = { title: title.value.trim(), type: 1, integral: '0' }
  if (editing) params.id = editing
  if (imgurl.value) params.imgurl = imgurl.value
  if (String(num.value).trim() !== '') params.num = String(num.value).trim()
  params.sort = sort.value
  params.subtype = subtype.value

  const priceText = String(price.value).trim()
  const paidText = paid.value.trim()
  const hasPaid = priceText !== '' || !emptyRich(paidText) || hadPaid.value
  if (hasPaid) {
    const priceNum = Number(priceText)
    if (!Number.isInteger(priceNum) || priceNum <= 0) {
      msg.value = hadPaid.value ? '这个商品原来是付费商品，价格不能留空。' : '付费商品的价格必须是正整数。'
      return
    }
    if (emptyRich(paidText)) {
      msg.value = '填了价格，就要补充买家付款后才看到的付费内容。'
      activeDoc.value = 'paid'
      return
    }
    params.price = priceNum
    params.vipDiscount = discount.value
    params.value = paidText
  }

  busy.value = true
  try {
    const payload: Record<string, unknown> = {
      params: JSON.stringify(params),
      text: bodyText,
      isMd: 0
    }
    if (!editing) payload.isSpace = 0
    const res = await bff.post<{ code: number; msg?: string }>(
      editing ? '/SProShop/editShop' : '/SProShop/addShop',
      payload
    )
    if (res?.code !== 1) {
      msg.value = res?.msg || '没提交上去，检查网络后再试一次。'
      return
    }
    await navigateTo(editing ? `/shop/${editing}` : '/me/shop')
  } finally {
    busy.value = false
  }
}
</script>
