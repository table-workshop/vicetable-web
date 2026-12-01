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

const stamp = computed(() => props.stamp || msgStamp(Number(props.msg.created || 0)))
/** 后端 type 可能是数字也可能是字符串 "0"，一律走 Number 再比（同 App） */
const kind = computed(() => Number(props.msg.type || 0))
const isTip = computed(() => kind.value === 4)
/** 系统提示要翻译控制码（ban/unban/0），原样显示就只剩英文字母 */
const tip = computed(() =>
  chatSystemTip(props.msg, { group: props.group, myUid: Number(auth.user?.uid || 0) })
)
/** 只有文本消息才走富文本渲染：图片/语音/转账的正文不该被当成帖子正文解析一遍 */
const html = computed(() =>
  kind.value === 0 ? chatHtml(props.msg.text, Boolean(auth.isVip), props.names || {}) : ''
)

const playable = computed(() => isPlayableAudio(props.msg.url))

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
  if (!props.msg.text) return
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
          :class="{ 'ct-bubble--wide': kind === 1 }"
          @pointerdown="pressStart"
          @pointerup="clearPress"
          @pointerleave="clearPress"
          @pointercancel="clearPress"
        >
          <template v-if="kind === 0">
            <div class="ct-text" v-html="html" />
          </template>
          <template v-else-if="kind === 1">
            <a class="ct-shot" :href="msg.url" target="_blank" rel="noopener noreferrer">
              <img :src="msg.url" alt="图片消息" loading="lazy" />
            </a>
          </template>
          <template v-else-if="kind === 2">
            <span class="ct-voice">
              <span class="ct-voice__dur">{{ Number(msg.duration || 0) }}″</span>
              <audio v-if="playable" :src="msg.url" controls preload="none" />
              <span v-else class="ct-voice__no">这条语音暂时听不了</span>
            </span>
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