<script setup lang="ts">
/**
 * 单条消息：气泡 + 时间，系统提示走居中条。专属页与消息面板共用这一份。
 * 对齐 App `pages/chat/chat.vue` 的模板分支：
 * 0 文本 / 1 图片 / 2 语音 / 4 系统提示 / 5 转账 / 其它「暂不支持的消息」。
 * 头像由调用方经 `#face` 插槽给（面板窄，不带头像）。
 */
import type { StarChatMsg } from '~/types/starpro'
import { copyText } from '~/utils/clipboard'
import {
  chatHtml,
  chatSystemTip,
  isPlayableAudio,
  msgStamp,
  transferClaimable,
  transferOf,
  transferRemainText,
  transferStatusText,
  videoShareOf,
  type TransferPayload
} from '~/utils/chatMsg'

const props = defineProps<{
  msg: StarChatMsg
  mine: boolean
  /** 站点货币名（SProMultiApp/info 必给，缺配置时那边已回落「金币」） */
  currencyName: string
  /** 群聊里 `ban` 是「管理员开启全体禁言」，私聊里是「屏蔽」，文案不同 */
  group?: boolean
  /** @[uid] 的 uid→昵称；缺键时 `renderRich` 回落「用户123」 */
  names?: Record<string, string>
  /** 管理员（administrator/editor）才出「删除」，对齐 App chat.vue:130 */
  moderate?: boolean
  /** 历史记录页要知道每条是谁说的（App `pages/chat/history.vue` 每行都带昵称） */
  sender?: string
  /** 历史记录页给绝对时间（`YYYY-MM-DD 时:分`）；会话页不传，走相对时间 */
  stamp?: string
}>()

const emit = defineEmits<{ 'tap-transfer': [TransferPayload]; remove: [] }>()

const auth = useAuth()
const { open: openPreview } = useImagePreview()

/** 图片消息在聊天里点开全屏，不跳浏览器新标签 */
function previewImage() {
  const src = String(props.msg.url || '').trim()
  if (src) openPreview([{ src, alt: '图片消息' }])
}

const stamp = computed(() => props.stamp || msgStamp(Number(props.msg.created || 0)))
/** 后端 type 可能是数字也可能是字符串 "0"，一律走 Number 再比（同 App） */
const kind = computed(() => Number(props.msg.type || 0))
const isTip = computed(() => kind.value === 4)
/** 系统提示要翻译控制码（ban/unban/0），原样显示就只剩英文字母 */
const tip = computed(() =>
  chatSystemTip(props.msg, { group: props.group, myUid: Number(auth.user?.uid || 0) })
)
/** App 的视频分享也是 type=0，但正文是协议 JSON；先认出来，别交给富文本 */
const share = computed(() => (kind.value === 0 ? videoShareOf(props.msg.text) : null))

/** 只有普通文本才走富文本渲染：图片/语音/转账的正文不该被当成帖子正文解析一遍 */
const html = computed(() =>
  kind.value === 0 && !share.value ? chatHtml(props.msg.text, Boolean(auth.isVip), props.names || {}) : ''
)

const playable = computed(() => isPlayableAudio(props.msg.url))
const audioEl = ref<HTMLAudioElement | null>(null)
const playing = ref(false)
const elapsed = ref(0)
const loadedDuration = ref(0)
const duration = computed(() => Number(props.msg.duration || 0) || loadedDuration.value || 0)
const progress = computed(() => (duration.value > 0 ? Math.min(1, elapsed.value / duration.value) : 0))
const voiceTime = computed(() => {
  const seconds = playing.value || elapsed.value > 0 ? elapsed.value : duration.value
  if (!seconds) return '语音'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
})
const wave = [5, 9, 6, 13, 8, 16, 7, 11, 17, 9, 6, 12, 8, 15, 10, 18, 7, 12, 9, 14, 6, 10, 8, 13, 5]

async function toggleVoice() {
  const audio = audioEl.value
  if (!audio || !playable.value) return
  if (audio.paused) {
    try {
      await audio.play()
    } catch {
      playing.value = false
    }
  } else {
    audio.pause()
    playing.value = false
  }
}

function onLoaded() {
  loadedDuration.value = Number(audioEl.value?.duration || 0)
}

function onTime() {
  elapsed.value = Number(audioEl.value?.currentTime || 0)
}

function onEnded() {
  playing.value = false
  elapsed.value = 0
  if (audioEl.value) audioEl.value.currentTime = 0
}

function seekVoice(ev: MouseEvent) {
  const audio = audioEl.value
  const el = ev.currentTarget as HTMLElement
  if (!audio || !duration.value) return
  const rect = el.getBoundingClientRect()
  const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / Math.max(1, rect.width)))
  audio.currentTime = ratio * duration.value
  elapsed.value = audio.currentTime
}

onBeforeUnmount(() => {
  audioEl.value?.pause()
})

/** 转账消息的正文是 JSON（金额/备注/单号/状态），解析失败就原样展示 */
const transfer = computed(() => transferOf(props.msg.text))
const payStatus = computed(() => Number(transfer.value.status || 0))
const payState = computed(() => (payStatus.value === 1 ? 'done' : payStatus.value === 2 ? 'back' : 'pending'))
/** 收款方还是付款方：只有收款方在「待领取」时看到的是「领取」 */
const isReceiver = computed(() => {
  const myUid = Number(auth.user?.uid || 0)
  return Boolean(myUid) && Number(transfer.value.toUid || 0) === myUid
})
const statusText = computed(() => transferStatusText(payStatus.value, isReceiver.value))
const expireText = computed(() => (payStatus.value === 0 ? transferRemainText(transfer.value.expireAt) : ''))
const claimable = computed(() => transferClaimable(transfer.value, Number(auth.user?.uid || 0)))

function onTransferTap() {
  emit('tap-transfer', transfer.value)
}

/** 长按 380ms 复制正文（对齐 App chat.vue:1215-1240 `onChatBubbleTouchStart`） */
const copied = ref('')
let pressTimer: ReturnType<typeof setTimeout> | null = null
let flashTimer: ReturnType<typeof setTimeout> | null = null

function pressStart() {
  if (!props.msg.text || share.value) return
  clearPress()
  pressTimer = setTimeout(() => {
    pressTimer = null
    void copyText(String(props.msg.text)).then((ok) => {
      copied.value = ok ? '已复制' : '复制没成功'
      if (flashTimer) clearTimeout(flashTimer)
      flashTimer = setTimeout(() => {
        copied.value = ''
        flashTimer = null
      }, 1600)
    })
  }, 380)
}

function clearPress() {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
}

onBeforeUnmount(() => {
  clearPress()
  if (flashTimer) clearTimeout(flashTimer)
})
</script>

<template>
  <li class="ct-row" :class="{ 'ct-row--mine': mine, 'ct-row--tip': isTip, 'ct-row--named': Boolean(sender) }">
    <span v-if="isTip" class="ct-tip">{{ tip }}</span>
    <template v-else>
      <span class="ct-face-slot"><slot name="face" /></span>
      <span v-if="sender" class="ct-sender">{{ sender }}</span>
      <div class="ct-stack">
        <div
          class="ct-bubble"
          :class="{ 'ct-bubble--wide': kind === 1, 'ct-bubble--share': Boolean(share) }"
          @pointerdown="pressStart"
          @pointerup="clearPress"
          @pointerleave="clearPress"
          @pointercancel="clearPress"
        >
          <template v-if="kind === 0 && share">
            <a
              class="ct-video"
              :class="{ 'is-static': !share.href }"
              :href="share.href || undefined"
              :tabindex="share.href ? undefined : -1"
              :aria-label="share.href ? `视频分享：${share.title}` : `视频分享：${share.title}（暂不可打开）`"
            >
              <span class="ct-video__cover">
                <img v-if="share.cover" :src="share.cover" alt="" loading="lazy" />
                <span v-else class="ct-video__fallback" aria-hidden="true"><AppIcon name="video" :size="24" /></span>
                <span class="ct-video__play" aria-hidden="true" />
              </span>
              <span class="ct-video__copy">
                <span class="ct-video__kicker">视频分享</span>
                <span class="ct-video__title">{{ share.title }}</span>
                <span class="ct-video__hint">{{ share.href ? '查看视频' : '视频内容' }}</span>
              </span>
            </a>
          </template>
          <template v-else-if="kind === 0">
            <div class="ct-text" v-html="html" />
          </template>
          <template v-else-if="kind === 1">
            <a class="ct-shot" :href="msg.url" target="_blank" rel="noopener noreferrer" @click.prevent="previewImage">
              <img :src="msg.url" alt="图片消息" loading="lazy" />
            </a>
          </template>
          <template v-else-if="kind === 2">
            <span v-if="playable" class="ct-voice" :class="{ 'is-playing': playing }">
              <button class="ct-voice__toggle" type="button" :aria-label="playing ? '暂停语音' : '播放语音'" @click="toggleVoice">
                <span class="ct-voice__glyph" :class="{ 'is-pause': playing }" aria-hidden="true" />
              </button>
              <button class="ct-voice__seek" type="button" aria-label="拖动语音进度" @click="seekVoice">
                <span class="ct-voice__bars" aria-hidden="true">
                  <i
                    v-for="(bar, i) in wave"
                    :key="i"
                    :class="{ 'is-passed': i / wave.length < progress }"
                    :style="{ height: bar + 'px' }"
                  />
                </span>
              </button>
              <span class="ct-voice__time">{{ voiceTime }}</span>
              <audio
                ref="audioEl"
                :src="msg.url"
                preload="metadata"
                @loadedmetadata="onLoaded"
                @timeupdate="onTime"
                @play="playing = true"
                @pause="playing = false"
                @ended="onEnded"
              />
            </span>
            <span v-else class="ct-voice__no">这条语音暂时听不了</span>
          </template>
          <template v-else-if="kind === 5">
            <button
              type="button"
              class="ct-pay"
              :class="'ct-pay--' + payState"
              :disabled="!transfer.transferId"
              :aria-label="claimable ? '点一下领取这笔转账' : '查看这笔转账的状态'"
              @click="onTransferTap"
            >
              <span class="ct-pay__head">
                <span class="ct-pay__k">转账</span>
                <span class="ct-pay__v">{{ transfer.amount || '—' }} {{ currencyName }}</span>
              </span>
              <span v-if="transfer.remark" class="ct-pay__note">{{ transfer.remark }}</span>
              <span class="ct-pay__foot">
                <span class="ct-pay__status" :class="{ 'is-claim': claimable }">{{ statusText }}</span>
                <span v-if="expireText" class="ct-pay__expire">{{ expireText }}</span>
              </span>
            </button>
          </template>
          <template v-else>
            <span class="ct-unsupported">暂不支持的消息</span>
          </template>
        </div>
        <div class="ct-meta">
          <span v-if="copied" class="ct-copy" role="status">{{ copied }}</span>
          <span class="ct-time">{{ stamp }}</span>
          <button
            v-if="moderate && msg.id"
            type="button"
            class="ct-mod"
            :aria-label="`删除这条消息（编号 ${msg.id}）`"
            @click="emit('remove')"
          >
            删除
          </button>
        </div>
      </div>
    </template>
  </li>
</template>