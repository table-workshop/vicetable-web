<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '实名认证' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">实名认证</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取认证状态…</p>
    <p v-else-if="note" class="mlist__note">{{ note }}</p>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">个人认证</h2>
        <span class="idf__tag" :class="identifyTagClass(consumer)">{{ identifyLabel(consumer, '已认证') }}</span>
      </div>
      <p class="idf__desc">认证后投稿不受限制，并获得认证标识。</p>
      <form v-if="consumer === 0" class="idf__form" @submit.prevent="submitConsumer(name, idCard)">
        <label class="idf__row">
          <span class="idf__k">姓名</span>
          <input v-model="name" class="idf__input" maxlength="20" placeholder="身份证上的姓名" />
        </label>
        <label class="idf__row">
          <span class="idf__k">身份证号</span>
          <input v-model="idCard" class="idf__input" maxlength="18" placeholder="18 位身份证号" />
        </label>
        <button class="idf__submit" type="submit" :disabled="busy">提交认证</button>
      </form>
    </section>

    <section class="idf">
      <div class="idf__head">
        <h2 class="idf__title">蓝V认证</h2>
        <span class="idf__tag" :class="identifyTagClass(company)">{{ identifyLabel(company, '已认证') }}</span>
      </div>
      <p class="idf__desc">企业 / 机构认证，通过后昵称旁展示蓝V标识。</p>
      <form v-if="company === 0" class="idf__form" @submit.prevent="submitCompany(title, reason)">
        <label class="idf__row">
          <span class="idf__k">认证称号</span>
          <input v-model="title" class="idf__input" maxlength="30" placeholder="展示的认证名称" />
        </label>
        <label class="idf__row">
          <span class="idf__k">申请理由</span>
          <textarea v-model="reason" class="idf__input" rows="3" maxlength="200" placeholder="说明认证用途" />
        </label>
        <button class="idf__submit" type="submit" :disabled="busy">提交申请</button>
      </form>
    </section>
  </main>
</template>

<script setup lang="ts">
import { identifyLabel, identifyTagClass, useIdentify } from '~/composables/useIdentify'

definePageMeta({ middleware: 'auth' })

const { consumer, company, loading, loaded, note, busy, load, submitConsumer, submitCompany } = useIdentify()

const name = ref('')
const idCard = ref('')
const title = ref('')
const reason = ref('')

await load()
useHead({ title: '实名认证 · ViceTable' })
</script>