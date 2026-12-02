<template>
  <main class="mlist shop-edit">
    <PageCrumb :items="crumbs" />
    <header class="mlist__head">
      <h1 class="mlist__title">{{ editing ? '修改商品' : '发布商品' }}</h1>
    </header>

    <p v-if="loadNote" class="mlist__state">{{ loadNote }}</p>

    <form v-else class="shop-edit__form" @submit.prevent="submit">
      <label class="shop-edit__row">
        <span class="shop-edit__label">商品标题</span>
        <input v-model="title" class="shop-edit__field" maxlength="80" placeholder="输入商品标题" />
      </label>

      <div class="shop-edit__row">
        <span class="shop-edit__label">商品封面</span>
        <figure v-if="imgurl" class="shop-edit__cover">
          <img :src="imgurl" alt="" loading="lazy" />
          <button class="shop-edit__coverdel" type="button" @click="imgurl = ''">换一张</button>
        </figure>
        <label v-else class="shop-edit__add">
          <input type="file" accept="image/*" hidden :disabled="uploading" @change="onPick" />
          {{ uploading ? '上传中…' : '上传封面' }}
        </label>
      </div>

      <div class="shop-edit__row">
        <span class="shop-edit__label">商品介绍</span>
        <textarea
          v-model="text"
          class="shop-edit__field shop-edit__text"
          :disabled="!textEditable"
          placeholder="输入商品介绍"
        />
        <p v-if="!textEditable" class="shop-edit__hint">
          这段介绍带图片或隐藏块，网页端保存会把它抹掉，所以这里只展示、不改动；要改请到 App。
        </p>
      </div>

      <div class="shop-edit__row">
        <label class="shop-edit__label" for="se-sort">商品大类</label>
        <select id="se-sort" v-model.number="sort" class="shop-edit__field">
          <option :value="0" disabled>请选择大类</option>
          <option v-for="row in parents" :key="row.id" :value="row.id">{{ row.name }}</option>
        </select>
      </div>

      <p v-if="!parents.length" class="shop-edit__hint">
        {{ typesNote || '后台还没配商品分类，配好之后这里才有得选。' }}
      </p>

      <div v-if="children.length" class="shop-edit__row">
        <label class="shop-edit__label" for="se-sub">商品小类</label>
        <select id="se-sub" v-model.number="subtype" class="shop-edit__field">
          <option v-for="row in children" :key="row.id" :value="row.id">{{ row.name }}</option>
        </select>
      </div>

      <label class="shop-edit__row">
        <span class="shop-edit__label">库存数量</span>
        <input v-model="num" class="shop-edit__field" type="number" min="0" placeholder="留空表示不限" />
      </label>

      <fieldset class="shop-edit__pay">
        <legend class="shop-edit__legend">付费内容（不填价格就是免费商品）</legend>

        <label class="shop-edit__row">
          <span class="shop-edit__label">价格（{{ currencyName }}）</span>
          <input v-model="price" class="shop-edit__field" type="number" min="1" step="1" placeholder="正整数" />
        </label>

        <div class="shop-edit__row">
          <label class="shop-edit__label" for="se-off">会员折扣</label>
          <select id="se-off" v-model="discount" class="shop-edit__field">
            <option v-for="row in DISCOUNTS" :key="row.value" :value="row.value">{{ row.label }}</option>
          </select>
        </div>

        <div class="shop-edit__row">
          <span class="shop-edit__label">付费内容</span>
          <textarea
            v-model="paid"
            class="shop-edit__field shop-edit__text"
            :disabled="!paidEditable"
            placeholder="买家付款后才看得到这部分"
          />
          <p v-if="!paidEditable" class="shop-edit__hint">
            已发布的付费内容带图片或隐藏块，网页端只展示、不改动；要改请到 App。
          </p>
        </div>
      </fieldset>

      <p v-if="msg" class="shop-edit__msg">{{ msg }}</p>

      <div class="shop-edit__foot">
        <button class="pill pill--fill nowrap" type="submit" :disabled="busy || uploading">
          {{ submitLabel }}
        </button>
      </div>
    </form>
  </main>
</template>

<script setup lang="ts">
/**
 * 发布 / 修改商品 —— App `pages/edit/addshop.vue` 的网页版（`SProShop/addShop` / `editShop`）。
 *
 * 上游只收一个 `params` JSON 串 + 正文：`{id?, title, type:1, imgurl?, num?, integral:"0", sort, subtype,
 * price?, vipDiscount?, value?}`，空字符串字段不发（App `removeObjectEmptyKey`）。
 * 付费内容在 App 里要先去 `payText` 页存一份 localStorage 再回填，网页端直接在同表单里填，
 * 语义一致：`value` 是买家付款后才看得到的那部分，`price`/`vipDiscount` 决定售价与会员折扣。
 */
import { useShopTypes } from '~/composables/useShopTypes'
import { plainToHtml, richToText } from '~/utils/richText'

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

/** App `pages/edit/addshop.vue` 取分类用 100 条（商城列表只取 50） */
const TYPE_LIMIT = 100
/** App `pages/edit/payText.vue` 的折扣档位 */
const DISCOUNTS = [
  { value: '0.0', label: 'VIP免费' },
  { value: '0.1', label: '1折' },
  { value: '0.2', label: '2折' },
  { value: '0.3', label: '3折' },
  { value: '0.4', label: '4折' },
  { value: '0.5', label: '5折' },
  { value: '0.6', label: '6折' },
  { value: '0.7', label: '7折' },
  { value: '0.8', label: '8折' },
  { value: '0.9', label: '9折' },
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
/** 分类表为空时页面顶上要给个说法：生产环境一开始就没有配分类 */
const typesNote = types.note

const title = ref('')
const crumbs = computed(() => {
  const trail = shopTrail(source)
  if (!editing) return [...trail, { label: '发布商品' }]
  return [
    ...trail,
    { label: title.value || '商品详情', to: shopPath(editing, '', source === 'me-shop' ? 'me-shop' : 'shop') },
    { label: '修改商品' },
  ]
})
const text = ref('')
const imgurl = ref('')
const num = ref('')
const sort = ref(0)
const subtype = ref(0)
const price = ref('')
const discount = ref('1.0')
const paid = ref('')
const loadNote = ref('')
const msg = ref('')
const busy = ref(false)
const uploading = ref(false)

/** 正文能否在网页里改：只有 `<p>`/`<br>` 的纯文本可以，带图片或隐藏块的只读 */
const textEditable = ref(true)
const paidEditable = ref(true)
const rawText = ref('')
const rawPaid = ref('')
/** 修改一个原本有付费内容的商品：价格不能被清空（App 同样会拦） */
const hadPaid = ref(false)

const children = computed(() => (sort.value ? types.childrenOf(sort.value) : []))

/** 提交按钮文案：改的是这一个词，别在模板里塞三元 */
const submitLabel = computed(() => (busy.value ? '提交中…' : editing ? '保存' : '发布商品'))

/** 换大类时把子类落到第一个；没有子类就归零（App `setSort`） */
watch(sort, () => {
  subtype.value = children.value[0]?.id ?? 0
})

function plainSafe(raw: string): boolean {
  const tags = String(raw || '').match(/<\/?[a-zA-Z][a-zA-Z0-9]*/g) || []
  if (tags.some((tag) => !/^<\/?(p|br)$/i.test(tag))) return false
  return !/\[(hide|vip|file|music|link)\]/i.test(raw)
}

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
    rawText.value = String(res.text || '')
    rawPaid.value = String(res.value || '')
    hadPaid.value = Boolean(rawPaid.value)
    textEditable.value = plainSafe(rawText.value)
    paidEditable.value = plainSafe(rawPaid.value)
    text.value = richToText(rawText.value)
    if (rawPaid.value) paid.value = richToText(rawPaid.value)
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

  if (!title.value.trim()) {
    msg.value = '请输入商品标题'
    return
  }
  const bodyText = textEditable.value ? plainToHtml(text.value).trim() : rawText.value
  if (!bodyText || bodyText === '<p><br></p>') {
    msg.value = '内容不可为空'
    return
  }
  if (!sort.value && !subtype.value) {
    msg.value = editing ? '请选择大类' : '请选择分类'
    return
  }

  const params: Record<string, unknown> = { title: title.value.trim(), type: 1, integral: '0' }
  if (editing) params.id = editing
  if (imgurl.value) params.imgurl = imgurl.value
  if (String(num.value).trim() !== '') params.num = String(num.value).trim()
  params.sort = sort.value
  params.subtype = subtype.value

  const priceText = String(price.value).trim()
  const hasPaid = priceText !== '' || paid.value.trim() !== '' || Boolean(rawPaid.value)
  if (hasPaid) {
    const priceNum = Number(priceText)
    if (!Number.isInteger(priceNum) || priceNum <= 0) {
      msg.value = hadPaid.value ? '这个商品原来是付费的，价格不能留空。' : '付费价格必须为正整数'
      return
    }
    const bodyPaid = paidEditable.value ? plainToHtml(paid.value).trim() : rawPaid.value
    if (!bodyPaid) {
      msg.value = '付费内容不能为空'
      return
    }
    params.price = priceNum
    params.vipDiscount = discount.value
    params.value = bodyPaid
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
      msg.value = res?.msg || '没提交上去，再试一次。'
      return
    }
    await navigateTo(editing ? `/shop/${editing}` : '/me/shop')
  } finally {
    busy.value = false
  }
}
</script>