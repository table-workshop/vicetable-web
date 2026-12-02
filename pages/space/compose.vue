<template>
  <main>
    <section class="page-head page-head--editor">
      <div class="container">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '动态', to: '/moments' }, { label: '发动态' }]" />
        <h1>{{ pageTitle }}</h1>
        <p class="page-head__lead">
          {{ editing ? '改完点保存，正文和原有内容都会原样留着。' : forwarding ? '写两句想法，或者直接转发。' : '发图文或视频动态；可以 @ 好友、塞表情，也可以只让自己看见。' }}
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container compose-page">
        <div v-if="!auth.logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再发。
        </div>

        <p v-else-if="!loaded" class="reply__gate">正在取动态…</p>

        <p v-else-if="unsupported" class="reply__gate">{{ msg || '这种动态暂不支持在网页端编辑' }}</p>

        <form v-else class="compose-layout" @submit.prevent="composer.submit()">
          <div class="compose-main">
            <div v-if="editing && typeNote" class="spc-type">
              <span class="spc-type__label">{{ typeLabel }}</span>
              {{ typeNote }}
            </div>

            <div v-if="!editing && !forwarding" class="spc-tabs" role="tablist" aria-label="动态类型">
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

            <section class="compose-pane space-pane">
              <header class="compose-pane__head">
                <div class="compose-pane__heading">
                  <span class="compose-eyebrow">动态内容</span>
                  <span class="compose-pane__desc">{{ mode === 4 ? '写一句配文，视频会展示在下方' : '分享此刻的想法、图片或链接' }}</span>
                </div>
                <span class="compose-pane__meta">{{ text.length }} / 1000</span>
              </header>

              <div class="space-toolbar" role="toolbar" aria-label="动态编辑工具">
                <span class="space-toolbar__label">插入</span>
                <button
                  type="button"
                  class="space-tool"
                  :class="{ 'is-on': emojiOpen }"
                  :aria-expanded="emojiOpen"
                  aria-label="表情"
                  title="表情"
                  @click="toggleEmoji"
                >
                  <AppIcon name="smile" :size="16" /><span>表情</span>
                </button>
                <button
                  type="button"
                  class="space-tool"
                  :class="{ 'is-on': mentionOpen }"
                  :aria-expanded="mentionOpen"
                  aria-label="提及用户"
                  title="提及用户"
                  @click="toggleMention"
                >
                  <span class="ce__glyph">@</span><span>提及</span>
                </button>
                <span class="space-toolbar__hint">换行会原样保留</span>
              </div>

              <SpaceTextEditor
                id="sp-text"
                ref="spaceEditor"
                v-model="text"
                class="space-editor"
                :maxlength="1000"
                :placeholder="placeholder"
              />
            </section>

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

            <section v-if="mode === 3 && commentParent" class="spc-forward" aria-label="被回复的评论">
              <p class="spc-forward__label">回复内容</p>
              <p class="spc-forward__body">
                <span v-if="commentParent.name" class="spc-forward__name">@{{ commentParent.name }}：</span>{{ commentParent.text }}
              </p>
            </section>

            <section v-if="articleCard" class="spc-linkcard" aria-label="文章分享">
              <p class="spc-linkcard__label">文章分享</p>
              <div class="spc-linkcard__body">
                <img v-if="articleCard.cover" class="spc-linkcard__pic" :src="articleCard.cover" alt="" loading="lazy">
                <div class="spc-linkcard__main">
                  <p class="spc-linkcard__title">{{ articleCard.title || '文章不存在' }}</p>
                  <p v-if="articleCard.text" class="spc-linkcard__desc">{{ articleCard.text }}</p>
                </div>
              </div>
            </section>

            <section v-if="shopCard" class="spc-linkcard" aria-label="商品分享">
              <p class="spc-linkcard__label">商品分享</p>
              <div class="spc-linkcard__body">
                <img v-if="shopCard.cover" class="spc-linkcard__pic" :src="shopCard.cover" alt="" loading="lazy">
                <div class="spc-linkcard__main">
                  <p class="spc-linkcard__title">{{ shopCard.title || '商品不存在' }}</p>
                  <p v-if="shopCard.id" class="spc-linkcard__meta">
                    {{ shopCard.price }} 元 · 剩余 {{ shopCard.num }}
                  </p>
                </div>
              </div>
            </section>

            <section v-if="postCard" class="spc-linkcard" aria-label="论坛帖子分享">
              <p class="spc-linkcard__label">论坛帖子分享</p>
              <NuxtLink v-if="postCard.id" class="spc-linkcard__link" :to="`/post/${postCard.id}`">
                {{ postCard.title || '帖子不存在' }}
              </NuxtLink>
              <p v-else class="spc-linkcard__title">帖子不存在</p>
            </section>

            <section v-if="mode === 2" class="spc-forward" aria-label="转发内容">
              <p class="spc-forward__label">转发内容</p>
              <p v-if="forwardAuthor" class="spc-forward__body">
                <span class="spc-forward__name">@{{ forwardAuthor }}：</span>{{ forwardText }}
              </p>
              <p v-else class="spc-forward__empty">{{ msg || '被转发的动态不存在' }}</p>
            </section>

            <section v-if="mode === 0" class="space-media">
              <div class="space-media__head">
                <span class="compose-eyebrow">图片</span>
                <span class="space-media__count">{{ pics.length }} / {{ MAX_PICS }}</span>
              </div>
              <div class="space-media__body">
                <figure v-for="(pic, i) in pics" :key="pic" class="space-media__pic">
                  <img :src="pic" alt="" loading="lazy" />
                  <button
                    type="button"
                    class="space-media__del"
                    :aria-label="`删掉第 ${i + 1} 张图`"
                    @click="removePic(i)"
                  >
                    <AppIcon name="close" :size="14" />
                  </button>
                </figure>
                <label v-if="pics.length < MAX_PICS" class="space-media__add">
                  <input type="file" accept="image/*" multiple hidden :disabled="uploading" @change="onPickImages" />
                  <AppIcon name="plus" :size="18" />
                  <span>{{ uploading ? '上传中…' : '添加图片' }}</span>
                </label>
              </div>
            </section>

            <section v-else-if="mode === 4" class="space-media">
              <div class="space-media__head">
                <span class="compose-eyebrow">视频</span>
              </div>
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
                  <AppIcon name="video" :size="24" />
                  <strong>还没有视频</strong>
                  <span>支持 MP4，单个文件不超过 10MB</span>
                </div>
                <div class="spc-video__acts">
                  <label class="pill pill--fill">
                    <input type="file" accept="video/mp4,video/*" hidden :disabled="uploading" @change="onPickVideo" />
                    {{ uploading ? '处理中…' : videoUrl ? '换一条视频' : '添加视频' }}
                  </label>
                  <button v-if="videoUrl" type="button" class="pill pill--quiet" @click="removeVideo">
                    <AppIcon name="trash" :size="14" />删除
                  </button>
                </div>
              </div>
            </section>

            <p v-if="msg" class="compose-msg space-msg">{{ msg }}</p>
          </div>

          <aside class="compose-side">
            <section class="compose-sidecard">
              <h2 class="compose-sidecard__title">发布设置</h2>
              <div class="space-visibility">
                <div class="space-visibility__copy">
                  <span class="space-visibility__label">仅自己可见</span>
                  <span class="space-visibility__desc">{{ onlyMe ? '这条动态只有你自己看得到' : '默认公开，会出现在关注流和主页' }}</span>
                </div>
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
              </div>
              <div v-if="editing && typeNote" class="space-note">
                <span class="space-note__label">{{ typeLabel }}</span>
                <span>{{ typeNote }}</span>
              </div>
            </section>

            <section class="compose-sidecard">
              <h2 class="compose-sidecard__title">发布提示</h2>
              <p class="space-hint">{{ hint }}</p>
            </section>

            <button type="submit" class="pill pill--fill space-submit" :disabled="busy || uploading || !canSubmit">
              <AppIcon name="send" :size="15" />{{ submitLabel }}
            </button>
          </aside>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { MentionUser } from '~/utils/mention'
import type { OwoGroupKey } from '~/utils/owo'
import { OWO_GROUPS, owoItems } from '~/utils/owo'
import type { SpaceMode } from '~/composables/useSpaceComposer'

useHead({ title: '发动态 · ViceTable' })

const route = useRoute()
const auth = useAuth()
const editId = route.query.postType === 'edit' ? Number(route.query.id) : 0
const forwardId = Number(route.query.type) === 2 ? Number(route.query.id) : 0
if (route.query.postType === 'edit' && !(editId > 0)) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}
if (Number(route.query.type) === 2 && !(forwardId > 0)) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}
const initialMode: SpaceMode = forwardId ? 2 : Number(route.query.type) === 4 ? 4 : 0
const composer = useSpaceComposer({
  mode: initialMode,
  editId,
  forwardId
})

const {
  mode,
  text,
  pics,
  videoUrl,
  videoPoster,
  onlyMe,
  busy,
  uploading,
  loaded,
  unsupported,
  editing,
  forwarding,
  pageTitle,
  typeLabel,
  typeNote,
  articleCard,
  shopCard,
  postCard,
  commentParent,
  forwardAuthor,
  forwardText,
  msg,
  canSubmit,
  submitLabel,
  setMode,
  addImages,
  removePic,
  uploadVideo,
  removeVideo
} = composer

await composer.load()

const MAX_PICS = 9
const placeholder = computed(() => {
  if (mode.value === 1) return '说说分享这篇文章的想法…'
  if (mode.value === 2) return '转发一下你的想法…'
  if (mode.value === 3) return '回复这条评论…'
  if (mode.value === 4) return '说点什么，再配一条视频…'
  if (mode.value === 5) return '说说分享这个商品的想法…'
  if (mode.value === 6) return '说说分享这篇帖子的想法…'
  return '分享你现在的想法…'
})
const hint = computed(() => {
  if (mode.value === 1) return '只修改动态正文，文章卡片会原样保留。'
  if (mode.value === 3) return '只修改评论正文，被回复的评论会原样保留。'
  if (mode.value === 5) return '只修改动态正文，商品卡片会原样保留。'
  if (mode.value === 6) return '只修改动态正文，原论坛帖子会原样保留。'
  if (mode.value === 4) return '视频会先上传再发布，封面由上传服务生成。'
  if (mode.value === 2) return '不写想法也可以，会以「转发了动态」发出。'
  return '单张图片不超过 10MB；换行会原样保留。'
})

const spaceEditor = ref<{
  insertMentions: (users: MentionUser[]) => void
  insertEmoji: (code: string) => void
} | null>(null)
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
  spaceEditor.value?.insertEmoji(code)
  emojiOpen.value = false
}

/** App `mentionAtPickerMixin`：确认后插入提及 chip（保存仍是 `@[uid]`），跳过自己 */
function addMentions(users: MentionUser[]) {
  const picked = users.filter((user) => Number(user.uid) !== myUid.value)
  if (!picked.length) {
    mentionOpen.value = false
    return
  }
  spaceEditor.value?.insertMentions(picked)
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