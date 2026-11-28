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

    <!-- @ 提及：App 用 components/mention-at-picker 底部弹层，这里塞进工具区，只保留搜索 -->
    <div v-if="atOpen" class="pd-at">
      <div class="pd-at__row">
        <label class="visually-hidden" for="pd-at-key">搜索用户</label>
        <input
          id="pd-at-key"
          :value="atKey"
          class="pd-at__input"
          type="text"
          placeholder="搜索用户"
          @input="emit('at-key', ($event.target as HTMLInputElement).value)"
          @keyup.enter="emit('search')"
        />
        <button class="pd-form__tool nowrap" type="button" :disabled="searching" @click="emit('search')">
          {{ searchLabel }}
        </button>
      </div>
      <ul v-if="atList.length" class="pd-at__list">
        <li v-for="u in atList" :key="'m' + u.uid">
          <button class="pd-at__item" type="button" @click="emit('mention', u)">
            <img :src="u.avatar" :alt="u.name" loading="lazy" />
            <span>{{ u.name }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="pd-at__empty">{{ atEmpty }}</p>
    </div>

    <p class="pd-form__hint">纯文字至少 4 个字；带图的评论不卡字数。评论会按站点审核规则处理。</p>
  </form>
</template>

<script setup lang="ts">
import { OWO_GROUPS, type OwoGroupKey, type OwoItem } from '~/utils/owo'
import type { MentionUser } from '~/composables/useCommentComposer'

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
  atKey: string
  atList: MentionUser[]
  searching: boolean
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
  'at-key': [v: string]
  search: []
  mention: [u: MentionUser]
  files: [evt: Event]
}>()

const toText = computed(() => (props.replyName ? `回复：@${props.replyName}` : '写评论'))
const sendLabel = computed(() => (props.busy ? '发' : '发送'))
const searchLabel = computed(() => (props.searching ? '搜' : '搜索'))
const atEmpty = computed(() => (props.atKey ? '未找到用户' : '输入昵称搜索，选中后插入 @[uid]'))

function onFiles(evt: Event) {
  emit('files', evt)
}
</script>
