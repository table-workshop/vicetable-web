<template>
  <form class="pd-form" @submit.prevent="emit('send')">
    <p class="pd-form__to">
      {{ toText }}
      <button class="pd-form__close" type="button" @click="emit('close')">收起</button>
    </p>
    <label class="visually-hidden" for="pd-draft">评论内容</label>
    <textarea
      id="pd-draft"
      :value="draft"
      rows="4"
      maxlength="5000"
      placeholder="善语结善缘，恶言伤人心"
      @input="emit('update:draft', ($event.target as HTMLTextAreaElement).value)"
      />

    <div v-if="pics.length" class="pd-form__pics">
      <span v-for="(p, i) in pics" :key="'u' + i" class="pd-form__pic">
        <img :src="p" :alt="`待发图 ${i + 1}`" />
        <button type="button" :aria-label="`移除第 ${i + 1} 张图`" @click="emit('drop', i)">×</button>
      </span>
    </div>

    <div class="pd-form__tools">
      <button
        class="pd-form__tool"
        :class="{ 'is-on': panel === 'emoji' }"
        type="button"
        @click="emit('panel', panel === 'emoji' ? 'none' : 'emoji')"
      >
        表情
      </button>
      <button class="pd-form__tool" :class="{ 'is-on': atOpen }" type="button" @click="emit('at', !atOpen)">
        @
      </button>
      <label class="pd-form__tool">
        图片
        <input class="visually-hidden" type="file" accept="image/*" multiple :disabled="uploading" @change="onFiles" />
      </label>
      <span v-if="uploading" class="pd-form__note">上传中…</span>
      <button class="pill pill--fill nowrap pd-form__send" type="submit" :disabled="busy">
        {{ sendLabel }}
      </button>
    </div>

    <div v-if="panel === 'emoji'" class="pd-emoji">
      <div class="pd-emoji__tabs">
        <button
          v-for="g in OWO_GROUPS"
          :key="g.key"
          class="pd-emoji__tab"
          :class="{ 'is-on': group === g.key }"
          type="button"
          @click="emit('group', g.key)"
        >
          {{ g.label }}
        </button>
      </div>
      <div class="pd-emoji__grid">
        <button
          v-for="e in list"
          :key="e.code"
          class="pd-emoji__btn"
          type="button"
          :title="e.text"
          @click="emit('emoji', e)"
        >
          <img :src="e.icon" :alt="e.text" loading="lazy" />
        </button>
      </div>
    </div>

    <!-- @ 提及：与会话输入区共用 App 同款选人（最近聊天 + 搜索 + 多选） -->
    <MentionPicker v-if="atOpen" @confirm="onMentions" @close="emit('at', false)" />

    <p class="pd-form__hint">纯文字至少 4 个字；带图的评论不卡字数。评论会按站点审核规则处理。</p>
  </form>
</template>

<script setup lang="ts">
import { OWO_GROUPS, type OwoGroupKey, type OwoItem } from '~/utils/owo'
import type { MentionUser } from '~/utils/mention'

const props = defineProps<{
  draft: string
  replyName: string
  pics: string[]
  uploading: boolean
  busy: boolean
  panel: 'none' | 'emoji'
  group: OwoGroupKey
  list: OwoItem[]
  atOpen: boolean
}>()

const emit = defineEmits<{
  'update:draft': [v: string]
  send: []
  close: []
  drop: [i: number]
  panel: [v: 'none' | 'emoji']
  emoji: [e: OwoItem]
  group: [key: OwoGroupKey]
  at: [v: boolean]
  mentions: [users: MentionUser[]]
  files: [evt: Event]
}>()

const toText = computed(() => (props.replyName ? `回复：@${props.replyName}` : '写评论'))
const sendLabel = computed(() => (props.busy ? '发' : '发送'))

function onMentions(users: MentionUser[]) {
  emit('mentions', users)
  emit('at', false)
}

function onFiles(evt: Event) {
  emit('files', evt)
}
</script>
