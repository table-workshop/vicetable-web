<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 发动态</p>
        <h1>说点什么</h1>
        <p class="page-head__lead">图片跟在文字后面发出去，最多 9 张；不想公开就勾上「仅自己可见」。</p>
      </div>
    </section>

    <section class="section">
      <div class="container compose">
        <div v-if="!logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再发。
        </div>

        <form v-else class="compose__card" @submit.prevent="submit">
          <div class="compose__row">
            <label class="compose__label" for="sp-text">内容</label>
            <textarea
              id="sp-text"
              v-model="text"
              class="compose__field compose__text"
              maxlength="1000"
              placeholder="分享你现在的想法…"
            />
          </div>

          <div class="compose__row">
            <span class="compose__label">图片</span>
            <div class="compose__pics">
              <figure v-for="(pic, i) in pics" :key="pic" class="compose__pic">
                <img :src="pic" alt="" loading="lazy" />
                <button
                  type="button"
                  class="compose__picdel"
                  :aria-label="`删掉第 ${i + 1} 张图`"
                  @click="removePic(i)"
                >
                  ×
                </button>
              </figure>
              <label v-if="pics.length < MAX_PICS" class="compose__add">
                <input type="file" accept="image/*" multiple hidden :disabled="uploading" @change="onPick" />
                {{ uploading ? '上传中…' : `加图片 ${pics.length}/${MAX_PICS}` }}
              </label>
            </div>
          </div>

          <ul class="st-list">
            <li class="st-row">
              <span class="st-row__text">
                <span class="st-row__label">仅自己可见</span>
                <span class="st-row__desc">{{ onlyMe ? '这条动态只有你自己看得到' : '默认公开，出现在关注流与圈子列表' }}</span>
              </span>
              <button
                class="st-sw"
                :class="{ 'is-on': onlyMe }"
                type="button"
                role="switch"
                :aria-checked="onlyMe"
                aria-label="仅自己可见"
                @click="onlyMe = !onlyMe"
              >
                <span class="st-sw__knob" />
              </button>
            </li>
          </ul>

          <p class="compose__hint">单张不超过 10MB；换行会原样保留。</p>

          <div class="compose__foot">
            <span class="compose__left">
              <span v-if="msg" class="compose__msg">{{ msg }}</span>
            </span>
            <button type="submit" class="pill pill--fill" :disabled="busy || uploading || !canSubmit">
              {{ submitLabel }}
            </button>
          </div>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const api = useBff()
const auth = useAuth()
const logged = computed(() => auth.logged)

/** 一条动态最多几张图：与 App `pages/space/post.vue` 的 9 宫格上限一致 */
const MAX_PICS = 9

const text = ref('')
const pics = ref<string[]>([])
const onlyMe = ref(false)
const busy = ref(false)
const uploading = ref(false)
const msg = ref('')

const uploader = useImageUpload()

/** App `addSpace:613` 只校验正文非空，图片与隐私都可选 */
const canSubmit = computed(() => Boolean(text.value.trim()))
const submitLabel = computed(() => (busy.value ? '发送中' : '发布'))

async function onPick(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length || uploading.value) return

  const room = MAX_PICS - pics.value.length
  if (room <= 0) return
  uploading.value = true
  msg.value = ''
  try {
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith('image/')) {
        msg.value = '只收图片'
        continue
      }
      const out = await uploader.upload(file, 'space')
      if (out.error) {
        msg.value = out.error
        continue
      }
      pics.value.push(out.url)
    }
    if (files.length > room) msg.value = `最多 ${MAX_PICS} 张图`
  } finally {
    uploading.value = false
  }
}

function removePic(index: number) {
  pics.value.splice(index, 1)
}

useHead({ title: '发动态 · ViceTable' })

async function submit() {
  if (busy.value || !canSubmit.value) return
  busy.value = true
  msg.value = ''
  try {
    // App `pages/space/post.vue:646-673`：换行写成 `||rn||`，图片用 `||` 连成一串，GET 提交
    const query: Record<string, unknown> = {
      type: 0,
      text: text.value.replace(/\r\n/g, '\n').replace(/\n/g, '||rn||'),
      pic: pics.value.join('||')
    }
    if (onlyMe.value) query.onlyMe = 1
    const res = await api.get<{ code: number; msg?: string }>('/SProSpace/addSpace', query)
    if (res?.code !== 1) {
      msg.value = res?.msg || '没发出去，再试一次。'
      return
    }
    await navigateTo('/me/moments')
  } finally {
    busy.value = false
  }
}
</script>