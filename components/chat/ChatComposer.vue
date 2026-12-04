<script setup lang="ts">
/**
 * 会话输入区（私聊与群聊共用同一条 `sendMsg` 通道）：文本（≤300）、OwO 表情、@ 提及（仅群聊）、图片、
 * 语音（MediaRecorder）、转账（仅私聊）。App 的分享面板网页端未做（见 SESSION_MEMO「仍未对标」）。
 */
import { OWO_GROUPS, owoItems, type OwoGroupKey, type OwoItem } from '~/utils/owo'
import { MSG_MAX_LENGTH } from '~/utils/chatMsg'
import { appendMentions, type MentionUser } from '~/utils/mention'
import { clipUnits } from '~/utils/text'
import { useInputSettings } from '~/composables/useInputSettings'

const props = defineProps<{
  disabled: boolean
  sending: boolean
  uploading: boolean
  /** 回调式 props：父级返回 false 表示没发出去，草稿要留着，不能让用户白打一遍 */
  onSend: (text: string) => Promise<boolean>
  onImage: (file: File) => Promise<boolean>
  onVoice: (file: File, duration: number) => Promise<boolean>
  /** 金额按字符串传：上游要的是 `/^\d+$/` 正整数，转成 number 会先把「1.5」悄悄变成 1 */
  onTransfer: (amount: string, remark: string) => Promise<boolean>
  /** 金额区间、开关与货币名：都来自 `useAppInfo().transfer`（那边已按 App 口径回落 1～999999 / 金币） */
  transferMin: number
  transferMax: number
  transferEnabled: boolean
  currencyName: string
  /** 从举报/帮助页跳进来时的预填内容（照 App chat.vue 的 text 参数） */
  initialText?: string
  /** 群聊才给 @ 提及入口：App 的输入栏 @ 按钮只在 type==1 时渲染。
   *  不叫 `group`：脚本里 `group` 已经是表情分组，模板会先解析到本地绑定，props 同名会被遮住。 */
  isGroup?: boolean
}>()

const auth = useAuth()
const draft = ref(clipUnits(props.initialText, MSG_MAX_LENGTH))
const panel = ref<'none' | 'emoji' | 'mention' | 'transfer'>('none')
const group = ref<OwoGroupKey>(OWO_GROUPS[0].key)
const items = computed<OwoItem[]>(() => owoItems(group.value))
const canSend = computed(() => !props.disabled && !props.sending && !!draft.value.trim())
const sendLabel = computed(() => (props.uploading ? '传图中' : props.sending ? '发送中' : '发送'))

/* 转账：金额只收数字，区间与备注长度交给 useChatThread.sendTransfer 统一校验 */
const payAmount = ref('')
const payRemark = ref('')
const payBusy = ref(false)
const payRange = computed(() => `${props.transferMin}～${props.transferMax}`)
const payReady = computed(() => /^\d+$/.test(payAmount.value) && !payBusy.value)

function typeAmount(ev: Event) {
  const input = ev.target as HTMLInputElement
  const digits = input.value.replace(/\D/g, '').slice(0, 7)
  payAmount.value = digits
  input.value = digits
}

/* 输入偏好在本地：回车是否直接发、选完表情要不要收面板（/settings/input 可改） */
const input = useInputSettings()
const enterHint = computed(() => (input.prefs.value.enterToSend ? 'Enter 发送' : 'Enter 换行'))

/* 语音：浏览器只保证 webm/ogg，上游按 App 的 type=2 收 url+duration；格式不合会在发送时回错 */
const recording = ref(false)
const seconds = ref(0)
const canRecord = computed(() => !props.disabled && !props.uploading && !props.sending)
let recorder: MediaRecorder | null = null
let chunks: BlobPart[] = []
let startedAt = 0
let tick: ReturnType<typeof setInterval> | null = null
/** 录音中的麦克风流：离开页面必须关掉，否则浏览器一直亮录音指示 */
let mic: MediaStream | null = null
let dead = false

onBeforeUnmount(() => {
  dead = true
  if (tick) clearInterval(tick)
  tick = null
  if (recorder && recorder.state !== 'inactive') recorder.stop()
  mic?.getTracks().forEach(t => t.stop())
  mic = null
})

async function toggleRecord() {
  if (recording.value) {
    recorder?.stop()
    return
  }
  if (!canRecord.value || typeof MediaRecorder === 'undefined') return
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    return
  }
  chunks = []
  startedAt = Date.now()
  seconds.value = 0
  recorder = new MediaRecorder(mic)
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  recorder.onstop = async () => {
    if (dead) return
    mic?.getTracks().forEach(t => t.stop())
    mic = null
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

function toggleTransfer() {
  panel.value = panel.value === 'transfer' ? 'none' : 'transfer'
}

async function confirmTransfer() {
  if (!payReady.value) return
  payBusy.value = true
  try {
    const ok = await props.onTransfer(payAmount.value, payRemark.value)
    if (ok) {
      payAmount.value = ''
      payRemark.value = ''
      panel.value = 'none'
    }
  } finally {
    payBusy.value = false
  }
}

function toggleEmoji() {
  panel.value = panel.value === 'emoji' ? 'none' : 'emoji'
}

function addEmoji(item: OwoItem) {
  draft.value = clipUnits(draft.value + item.code, MSG_MAX_LENGTH)
  if (!input.prefs.value.emojiStay) panel.value = 'none'
}

function toggleMention() {
  panel.value = panel.value === 'mention' ? 'none' : 'mention'
}

/**
 * 插入 @[uid]：协议字符也算长度，拼完超过 300 就不动草稿——
 * 截断会把 `@[123]` 切成半截，发出去既不成提及也找不回原 ID。
 */
function addMentions(users: MentionUser[]) {
  const next = appendMentions(draft.value, users, Number(auth.user?.uid || 0))
  if (next.length <= MSG_MAX_LENGTH) draft.value = next
  panel.value = 'none'
}

async function submit() {
  if (!canSend.value) return
  const text = draft.value
  if (await props.onSend(text)) draft.value = ''
}

/** 输入法上屏那一下也会派发 enter（isComposing / keyCode 229），只该确认候选词，不该把半句发出去 */
function onEnter(ev: KeyboardEvent) {
  if (ev.isComposing || ev.keyCode === 229) return
  input.hydrate()
  // 关掉「回车发送」后回车就是换行：不拦默认行为，让 textarea 自己插入换行
  if (!input.prefs.value.enterToSend) return
  ev.preventDefault()
  submit()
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
    <div v-if="panel === 'transfer'" class="ct-form__panel ct-form__panel--pay" role="group" aria-label="转账">
      <p class="ct-pay__hint">金额为整数，{{ payRange }} {{ currencyName }}；备注可留空，最多 50 字。</p>
      <div class="ct-pay__fields">
        <label class="ct-pay__field">
          <span class="ct-pay__label">金额</span>
          <input
            class="ct-input"
            :value="payAmount"
            inputmode="numeric"
            autocomplete="off"
            placeholder="整数"
            @input="typeAmount"
          />
        </label>
        <label class="ct-pay__field">
          <span class="ct-pay__label">备注</span>
          <input v-model="payRemark" class="ct-input" maxlength="50" autocomplete="off" placeholder="选填" />
        </label>
      </div>
      <div class="ct-form__row">
        <button type="button" class="pill pill--fill nowrap" :disabled="!payReady" @click="confirmTransfer">
          {{ payBusy ? '转账中' : '确认转账' }}
        </button>
        <button type="button" class="pill pill--quiet nowrap" @click="panel = 'none'">取消</button>
      </div>
    </div>
    <MentionPicker
      v-if="panel === 'mention'"
      @confirm="addMentions"
      @close="panel = 'none'"
    />
    <div class="ct-form__compose">
      <textarea
        v-model="draft"
        class="ct-input ct-form__text"
        rows="1"
        :maxlength="MSG_MAX_LENGTH"
        :disabled="disabled"
        placeholder="发消息…"
        aria-label="消息内容"
        @keydown.enter.exact="onEnter"
      />
      <button type="button" class="ct-send nowrap" :disabled="!canSend" @click="submit">
        <AppIcon v-if="!sending && !uploading" name="send" :size="15" />
        <span>{{ sendLabel }}</span>
      </button>
    </div>
    <div class="ct-form__tools" role="group" aria-label="消息工具">
      <button
        type="button"
        class="ct-key nowrap"
        :class="{ 'is-armed': panel === 'emoji' }"
        :aria-expanded="panel === 'emoji'"
        :disabled="disabled"
        @click="toggleEmoji"
      >
        <AppIcon name="smile" :size="15" />
        <span>表情</span>
      </button>
      <label class="ct-key ct-key--file nowrap">
        <AppIcon name="image" :size="15" />
        <span>图片</span>
        <input type="file" accept="image/*" hidden :disabled="disabled || uploading" @change="pick" />
      </label>
      <button
        v-if="recording || canRecord"
        type="button"
        class="ct-key nowrap"
        :class="{ 'is-on': recording }"
        :aria-pressed="recording"
        @click="toggleRecord"
      >
        <span>{{ recording ? `停止 ${seconds}s` : '录音' }}</span>
      </button>
      <button
        v-if="transferEnabled"
        type="button"
        class="ct-key nowrap"
        :class="{ 'is-armed': panel === 'transfer' }"
        :aria-expanded="panel === 'transfer'"
        :disabled="disabled || sending"
        @click="toggleTransfer"
      >
        <span>转账</span>
      </button>
      <button
        v-if="isGroup"
        type="button"
        class="ct-key nowrap"
        :class="{ 'is-armed': panel === 'mention' }"
        :aria-expanded="panel === 'mention'"
        :disabled="disabled"
        @click="toggleMention"
      >
        <span>@ 提及</span>
      </button>
    </div>
    <p class="ct-form__foot">
      <span class="ct-form__hint">{{ enterHint }} · Shift + Enter 换行</span>
      <span>{{ draft.length }}/{{ MSG_MAX_LENGTH }}</span>
    </p>
  </section>
</template>
