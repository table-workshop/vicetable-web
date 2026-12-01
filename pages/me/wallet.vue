<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的钱包' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的钱包</h1>
    </header>

    <section class="pay-balance">
      <p class="pay-balance__num">{{ balance }}</p>
      <p class="pay-balance__unit">{{ currencyName }}</p>
    </section>

    <h2 class="mlist__subtitle">收支明细</h2>
    <p v-if="copied" class="mlist__note" role="status">{{ copied }}</p>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="loaded && !rows.length" class="mlist__state">{{ loadNote || '暂时没有数据' }}</p>

    <ul v-if="rows.length" class="pay-rows">
      <li v-for="(row, i) in rows" :key="row.outTradeNo || i" class="pay-row">
        <button class="pay-row__body" type="button" @click="copyTrade(row)">
          <span class="pay-row__subject nowrap">
            {{ row.subject || '收支' }}
            <span v-if="Number(row.status) === 0" class="pay-row__unpaid">未支付</span>
          </span>
          <span class="pay-row__time">{{ stampDate(row.created) }}</span>
        </button>
        <p class="pay-row__amount" :class="{ 'is-add': isAdd(row) }">
          {{ isAdd(row) ? '+' : '-' }}{{ row.totalAmount }}
        </p>
      </li>
    </ul>

    <p v-if="rows.length" class="mlist__note">点一行可以复制交易号；只显示最近 30 条。</p>
  </main>
</template>

<script setup lang="ts">
/** 我的钱包。对齐 App `pages/user/assets.vue`：余额 + 收支明细（± 号、未支付标记、交易号可复制）。 */
import { copyText } from '~/utils/clipboard'
import { useAppInfo } from '~/composables/useAppInfo'
import type { PayLog } from '~/composables/usePayLogs'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { currencyName } = useAppInfo()

/** App assets.vue 每次 onShow 都回源 userStatus；这里同样先刷新快照，余额不能拿登录时的旧值 */
await auth.refresh()
const balance = computed(() => String(auth.user?.assets ?? 0))

const { rows, loading, loaded, note: loadNote, load } = usePayLogs()
await load()

const copied = useState<string>('wallet-copied', () => '')
/** 上次复制留下的提示不要跨次进页面还挂着 */
onMounted(() => { copied.value = '' })

const isAdd = (row: PayLog) => Boolean(row.isAdd)

async function copyTrade(row: PayLog) {
  const id = String(row.outTradeNo || '')
  if (!id) return
  copied.value = (await copyText(id)) ? '交易号已复制：' + id : '交易号没复制成功，手动记一下：' + id
}

useHead({ title: '我的钱包 · ViceTable' })
</script>