<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 发动态</p>
        <h1>说点什么</h1>
        <p class="page-head__lead">
          发图文或视频动态；可以 @ 好友、塞表情，也可以只让自己看见。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container compose">
        <div v-if="!auth.logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再发。
        </div>

        <form v-else class="compose__card" @submit.prevent="composer.submit()">
          <div class="spc-tabs" role="tablist" aria-label="动态类型">
            <button
              type="button"
              class="spc-tab"
              :class="{ 'is-on': mode === 0 }"
              role="tab"
              :aria-selected="mode === 0"
              @click="setMode(0)"
            >
              图文动态
            </button>
            <button
              type="button"
              class="spc-tab"
              :class="{ 'is-on': mode === 4 }"
              role="tab"
              :aria-selected="mode === 4"
              @click="setMode(4)"
            >
              视频动态
            </button>
          </div>

          <div class="compose__row">
            <label class="compose__label" for="sp-text">内容</label>
            <textarea
              id="sp-text"
              v-model="text"
              class="compose__field compose__text"
              maxlength="1000"
              :placeholder="mode === 4 ? '说点什么，再配一条视频…' : '分享你现在的想法…'"
            />
          </div>

          <div class="spc-tools">
            <button
              type="button"
              class="spc-tool"
              :class="{ 'is-on': emojiOpen }"
              :aria-expanded="emojiOpen"
              aria-label="表情"
              @click="toggleEmoji"
            >
              表情
            </button>
            <button
              type="button"
              class="spc-tool"
              :class="{ 'is-on': mentionOpen }"
              :aria-expanded="mentionOpen"
              aria-label="提及用户"
              @click="toggleMention"
            >
              @
            </button>
            <span class="spc-tools__hint">换行会原样保留</span>
          </div>

          <section v-if="emojiOpen" class="spc-panel" aria-label="表情面板">
            <div class="spc-emoji__tabs">
              <button
                v-for="group in OWO_GROUPS"
                :key="group.key"
                type="button"
                class="spc-emoji__tab"
                :class="{ 'is-on': emojiGroup === group.key }"
                @click="emojiGroup = group.key"
              >
                {{ group.label }}
              </button>
            </div>
            <div class="spc-emoji__grid">
              <button
                v-for="item in emojiList"
                :key="item.code"
                type="button"
                class="spc-emoji__item"
                :title="item.text"
                :aria-label="item.text"
                @click="insertEmoji(item.code)"
              >
                <img :src="item.icon" :alt="item.text" loading="lazy" />
              </button>
            </div>
          </section>

          <MentionPicker
            v-if="mentionOpen"
            class="spc-mention"
            @confirm="addMentions"
            @close="mentionOpen = false"
          />

          <div v-if="mode === 0" class="compose__row">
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
                <input type="file" accept="image/*" multiple hidden :disabled="uploading" @change="onPickImages" />
                {{ uploading ? '上传中…' : `加图片 ${pics.length}/${MAX_PICS}` }}
              </label>
            </div>
          </div>

          <div v-else class="compose__row">
            <span class="compose__label">视频</span>
            <div class="spc-video">
              <video
                v-if="videoUrl"
                class="spc-video__player"
                :src="videoUrl"
                :poster="videoPoster || undefined"
                controls
                preload="metadata"
                playsinline
              />
              <div v-else class="spc-video__empty">
                <strong>还没有视频</strong>
                <span>支持 MP4，单个文件不超过 10MB</span>
              </div>
              <div class="spc-video__acts">
                <label class="pill pill--fill">
                  <input type="file" accept="video/mp4,video/*" hidden :disabled="uploading" @change="onPickVideo" />
                  {{ uploading ? '处理中…' : videoUrl ? '换一条视频' : '添加视频' }}
                </label>
                <button v-if="videoUrl" type="button" class="pill pill--quiet" @click="removeVideo">
                  删除
                </button>
              </div>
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

          <p class="compose__hint">
            {{ mode === 4 ? '视频会先上传再发布，封面由上传服务生成。' : '单张图片不超过 10MB；换行会原样保留。' }}
          </p>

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
import type { MentionUser } from '~/utils/mention'
import type { OwoGroupKey } from '~/utils/owo'
import { appendMentions } from '~/utils/mention'
import { OWO_GROUPS, owoItems } from '~/utils/owo'
import type { SpaceMode } from '~/composables/useSpaceComposer'

useHead({ title: '发动态 · ViceTable' })

const route = useRoute()
const auth = useAuth()
const initialMode: SpaceMode = Number(route.query.type) === 4 ? 4 : 0
const composer = useSpaceComposer(initialMode)

const {
  mode,
  text,
  pics,
  videoUrl,
  videoPoster,
  onlyMe,
  busy,
  uploading,
  msg,
  canSubmit,
  submitLabel,
  setMode,
  addImages,
  removePic,
  uploadVideo,
  removeVideo
} = composer

const MAX_PICS = 9

const emojiOpen = ref(false)
const mentionOpen = ref(false)
const emojiGroup = ref<OwoGroupKey>('paopao')
const emojiList = computed(() => owoItems(emojiGroup.value))
const myUid = computed(() => Number(auth.user?.uid || 0))

function toggleEmoji() {
  emojiOpen.value = !emojiOpen.value
  if (emojiOpen.value) mentionOpen.value = false
}

function toggleMention() {
  mentionOpen.value = !mentionOpen.value
  if (mentionOpen.value) emojiOpen.value = false
}

/** App `setOwO()`：表情代号直接追加在正文末尾，保存后由详情页渲染 */
function insertEmoji(code: string) {
  text.value += code
  emojiOpen.value = false
}

/** App `mentionAtPickerMixin`：确认后追加 `@[uid] `，跳过自己 */
function addMentions(users: MentionUser[]) {
  if (!users.length) return
  text.value = appendMentions(text.value, users, myUid.value)
  mentionOpen.value = false
}

async function onPickImages(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  const room = MAX_PICS - pics.value.length
  if (!files.length || room <= 0) return
  if (files.length > room) msg.value = `最多 ${MAX_PICS} 张图`
  await addImages(files, room)
}

async function onPickVideo(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await uploadVideo(file)
}
</script>