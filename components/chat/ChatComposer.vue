<script setup lang="ts">
/**
 * 私聊输入区：文本（≤300）、OwO 表情、图片、语音（MediaRecorder）。
 * App 还有转账、@ 提及、群聊分享面板；网页端只做这四样，别的入口不摆出来。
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
  onVoice: (file: File, duration: number) => Promise<boolean>
  onTransfer: (amount: number, remark: string) => Promise<boolean>
  /** 从举报/帮助页跳进来时的预填内容（照 App chat.vue 的 text 参数） */
  initialText?: string
}>()

const draft = ref(String(props.initialText || '').slice(0, MSG_MAX_LENGTH))
const panel = ref<'none' | 'emoji'>('none')
const group = ref<string>(OWO_GROUPS[0]?.key || 'paopao')
const items = computed<OwoItem[]>(() => owoItems(group.value))
const canSend = computed(() => !props.disabled && !props.sending && !!draft.value.trim())
const sendLabel = computed(() => (props.uploading ? '传图中' : props.sending ? '发送中' : '发送'))

/* 语音：浏览器只保证 webm/ogg，上游按 App 的 type=2 收 url+duration；格式不合会在发送时回错 */
const recording = ref(false)
const seconds = ref(0)
const canRecord = computed(() => !props.disabled && !props.uploading && !props.sending)
let recorder: MediaRecorder | null = null
let chunks: BlobPart[] = []
let startedAt = 0
let tick: ReturnType<typeof setInterval> | null = null

async function toggleRecord() {
  if (recording.value) {
    recorder?.stop()
    return
  }
  if (!canRecord.value || typeof MediaRecorder === 'undefined') return
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    return
  }
  chunks = []
  startedAt = Date.now()
  seconds.value = 0
  recorder = new MediaRecorder(stream)
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  recorder.onstop = async () => {
    stream.getTracks().forEach(t => t.stop())
    if (tick) clearInterval(tick)
    tick = null
    recording.value = false
    const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
    if (!chunks.length) return
    const type = recorder?.mimeType || 'audio/webm'
    const blob = new Blob(chunks, { type })
    const ext = type.includes('ogg') ? 'ogg' : 'webm'
    await props.onVoice(new File([blob], 'voice.' + ext, { type }), duration)
  }
  recorder.start()
  recording.value = true
  tick = setInterval(() => {
    seconds.value = Math.round((Date.now() - startedAt) / 1000)
  }, 500)
}

async function transfer() {
  if (props.disabled || props.sending) return
  const raw = window.prompt('转账金额')
  if (raw === null) return
  const amount = Number(raw)
  if (!Number.isFinite(amount) || amount <= 0) return
  const remark = window.prompt('备注（可留空）') || ''
  await props.onTransfer(amount, remark)
}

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
      <button
        v-if="canRecord"
        type="button"
        class="ct-key nowrap"
        :class="{ 'is-on': recording }"
        :aria-pressed="recording"
        @click="toggleRecord"
      >
        {{ recording ? `停止 ${seconds}s` : '录音' }}
      </button>
      <button type="button" class="ct-key nowrap" :disabled="disabled || sending" @click="transfer">转账</button>
      <button type="button" class="pill pill--fill ct-send nowrap" :disabled="!canSend" @click="submit">
        {{ sendLabel }}
      </button>
    </div>
    <p class="ct-form__foot">
      <span>{{ draft.length }}/{{ MSG_MAX_LENGTH }}</span>
    </p>
  </section>
</template>
