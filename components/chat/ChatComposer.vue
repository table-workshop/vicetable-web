<script setup lang="ts">
/**
 * 私聊输入区：文本（≤300）、OwO 表情、图片发送。
 * App 还有语音录制、转账、@ 提及、群聊分享面板——网页端这些都要新增协议或新增页面，一律标待开放。
 */
import { OWO_GROUPS, owoItems, type OwoItem } from '~/utils/owo'
import { MSG_MAX_LENGTH } from '~/utils/chatMsg'

const props = defineProps<{
  disabled: boolean
  sending: boolean
  uploading: boolean
  /** 回调式 props：父级返回 false 表示没发出去，草稿要留着，不能让用户白打一遍 */
  onSend: (text: string) => Promise<boolean>
  onImage: (file: File) => Promise<boolean>
  /** 从举报/帮助页跳进来时的预填内容（照 App chat.vue 的 text 参数） */
  initialText?: string
}>()

const draft = ref(String(props.initialText || '').slice(0, MSG_MAX_LENGTH))
const panel = ref<'none' | 'emoji'>('none')
const group = ref<string>(OWO_GROUPS[0]?.key || 'paopao')
const items = computed<OwoItem[]>(() => owoItems(group.value))
const canSend = computed(() => !props.disabled && !props.sending && !!draft.value.trim())
const sendLabel = computed(() => (props.uploading ? '传图中' : props.sending ? '发送中' : '发送'))

function toggleEmoji() {
  panel.value = panel.value === 'emoji' ? 'none' : 'emoji'
}

function addEmoji(item: OwoItem) {
  draft.value = (draft.value + item.code).slice(0, MSG_MAX_LENGTH)
}

async function submit() {
  if (!canSend.value) return
  const text = draft.value
  if (await props.onSend(text)) draft.value = ''
}

async function pick(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await props.onImage(file)
}
</script>

<template>
  <section class="ct-form">
    <div v-if="panel === 'emoji'" class="ct-form__panel" role="group" aria-label="表情">
      <div class="ct-form__tabs">
        <button
          v-for="g in OWO_GROUPS"
          :key="g.key"
          type="button"
          class="ct-form__tab"
          :class="{ 'is-on': g.key === group }"
          @click="group = g.key"
        >
          {{ g.label }}
        </button>
      </div>
      <ul class="ct-form__emos">
        <li v-for="it in items" :key="it.code">
          <button type="button" class="ct-form__emo" :title="it.text" @click="addEmoji(it)">
            <img :src="it.icon" :alt="it.text" width="26" height="26" />
          </button>
        </li>
      </ul>
    </div>
    <div class="ct-form__row">
      <button
        type="button"
        class="ct-key nowrap"
        :aria-expanded="panel === 'emoji'"
        :disabled="disabled"
        @click="toggleEmoji"
      >
        表情
      </button>
      <label class="ct-key ct-key--file nowrap">
        图片
        <input type="file" accept="image/*" hidden :disabled="disabled || uploading" @change="pick" />
      </label>
      <textarea
        v-model="draft"
        class="ct-input"
        rows="2"
        :maxlength="MSG_MAX_LENGTH"
        :disabled="disabled"
        placeholder="发消息…"
        @keydown.enter.exact.prevent="submit"
      />
      <button type="button" class="pill pill--fill ct-send nowrap" :disabled="!canSend" @click="submit">
        {{ sendLabel }}
      </button>
    </div>
    <p class="ct-form__foot">
      <span>{{ draft.length }}/{{ MSG_MAX_LENGTH }}</span>
      <span class="ct-form__soon">语音、转账、@ 提及待开放</span>
    </p>
  </section>
</template>
