<template>
  <section ref="sectionEl" class="pd-c">
    <div class="pd-c__head">
      <h2 class="pd-c__title">{{ total }} 条评论</h2>
      <div class="pd-c__modes">
        <button class="pd-c__mode" :class="{ 'is-on': !onlyOwner }" type="button" @click="setOnlyOwner(false)">
          全部评论
        </button>
        <button class="pd-c__mode" :class="{ 'is-on': onlyOwner }" type="button" @click="setOnlyOwner(true)">
          只看楼主
        </button>
      </div>
      <button class="pill pill--fill pd-c__write" type="button" @click="openComposer()">写评论</button>
    </div>

    <ul v-if="comments.length" class="pd-c__list">
      <PostCommentItem
        v-for="c in comments"
        :key="'c' + c.id"
        :comment="c"
        :names="names"
        :actions="thread.sheetActions(c)"
        @like="thread.like(c)"
        @reply="openComposer(c)"
        @act="(key) => onAct(c, key)"
      />
    </ul>
    <p v-else class="empty">还没有人评论。第一条留给你。</p>

    <div v-if="comments.length && !done" class="pd-c__more">
      <button class="pill nowrap" type="button" :disabled="loadingMore" @click="thread.load()">
        {{ moreLabel }}
      </button>
    </div>

    <PostComposer
      v-if="composer.composerOpen.value"
      :draft="composer.draft.value"
      :reply-name="replyName"
      :pics="composer.pics.value"
      :uploading="composer.uploading.value"
      :busy="composer.addingComment.value"
      :panel="composer.panel.value"
      :group="composer.emojiGroup.value"
      :list="composer.emojiList.value"
      :at-open="composer.mentionOpen.value"
      @update:draft="composer.draft.value = $event"
      @send="composer.send()"
      @close="composer.close()"
      @drop="composer.dropPic"
      @panel="(v) => (composer.panel.value = v)"
      @emoji="composer.addEmoji"
      @group="(k) => (composer.emojiGroup.value = k)"
      @at="(v) => (composer.mentionOpen.value = v)"
      @files="composer.pickFiles"
    />
    <p v-else-if="!logged" class="pd-form__gate">想评论得先<NuxtLink to="/login">登录</NuxtLink>。账号还是 App 那个。</p>
    <p v-else class="pd-form__gate">
      <button class="pill" type="button" @click="openComposer()">写评论</button>
      <span class="pd-form__gate-note">纯文字至少 4 个字。</span>
    </p>
  </section>
</template>

<script setup lang="ts">
import type { StarComment, StarUser } from '~/types/starpro'
import type { SheetAction } from '~/utils/postPermissions'
import { commentReportTo } from '~/utils/reportLink'
import { userDisplayName } from '~/utils/mention'

const props = defineProps<{
  id: number
  authorUid: number
  myUid: number
  logged: boolean
  purview: number
  group: string
  names: Record<string, string>
  initial: { comments: StarComment[]; total: number }
  feedback: ReturnType<typeof useFeedback>
}>()

const emit = defineEmits<{ changed: [] }>()

const thread = useCommentThread({
  id: props.id,
  authorUid: computed(() => props.authorUid),
  myUid: computed(() => props.myUid),
  logged: computed(() => props.logged),
  purview: computed(() => props.purview),
  group: computed(() => props.group),
  initial: props.initial,
  feedback: props.feedback,
  names: computed(() => props.names)
})

const composer = useCommentComposer({
  id: props.id,
  logged: computed(() => props.logged),
  feedback: props.feedback,
  onSent: async () => {
    await thread.reload()
    emit('changed')
  }
})

const sectionEl = ref<HTMLElement | null>(null)

/** 打开输入区后带到视口中央并聚焦，避免长评论列表里“点了没反应” */
async function openComposer(target?: StarComment) {
  composer.open(target)
  if (!composer.composerOpen.value) return
  await nextTick()
  const form = sectionEl.value?.querySelector<HTMLElement>('.pd-form')
  form?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  form?.querySelector<HTMLElement>('[contenteditable="true"], textarea')?.focus({ preventScroll: true })
}

const { comments, total, onlyOwner, loadingMore, done, moreLabel, setOnlyOwner } = thread
const replyName = computed(() => userDisplayName(composer.replyTo.value?.userJson))

/** 评论接口不返回 lvrz/lvrzName，按 uid 补齐后写回 userJson，蓝V组件即可复用 */
const badges = useUserBadges()
async function hydrateBadges() {
  const list = comments.value || []
  await badges.ensure(list.map((c) => c.userJson?.uid))
  for (const c of list) {
    const info = badges.info(c.userJson?.uid)
    if (!info?.lvrz) continue
    c.userJson = { ...(c.userJson || {}), lvrz: info.lvrz, lvrzName: info.lvrzName } as StarUser
  }
}
await hydrateBadges()
watch(
  () => comments.value.map((c) => c.userJson?.uid || 0).join(','),
  () => void hydrateBadges()
)

function onAct(c: StarComment, key: SheetAction['key']) {
  if (key === 'report') void navigateTo(commentReportTo(props.id, c, props.names))
  else if (key === 'copy') thread.copy(c)
  else if (key === 'audit') thread.review(c)
  else if (key === 'delete') thread.remove(c)
}
</script>
