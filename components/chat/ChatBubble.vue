<script setup lang="ts">
/**
 * 单条私聊消息气泡。对齐 App `pages/chat/chat.vue` 的模板分支：
 * 0 文本 / 1 图片 / 2 语音 / 4 系统提示（居中条，不进气泡）/ 5 转账 / 其它「暂不支持的消息」。
 * 管理员在群里才有的「删除/禁言」不在此实现（网页端不做群聊）。
 */
import type { StarChatMsg } from '~/types/starpro'
import {
  isPlayableAudio,
  msgStamp,
  transferClaimable,
  transferOf,
  transferRemainText,
  transferStatusText,
  type TransferPayload
} from '~/utils/chatMsg'
import { renderRich } from '~/utils/richText'

const props = defineProps<{
  msg: StarChatMsg
  mine: boolean
  peerUid: number
  peerAvatar: string
  peerInitial: string
  /** 站点货币名（SProMultiApp/info），转账卡片上跟着金额一起出现 */
  currencyName?: string
}>()

const emit = defineEmits<{ 'tap-transfer': [TransferPayload] }>()

const auth = useAuth()

const stamp = computed(() => msgStamp(Number(props.msg.created || 0)))
/** 后端 type 可能是数字也可能是字符串 "0"，一律走 Number 再比（同 App） */
const kind = computed(() => Number(props.msg.type || 0))
const isTip = computed(() => kind.value === 4)
const html = computed(() =>
  renderRich(String(props.msg.text || ''), {
    isComment: false,
    isVip: Boolean(auth.isVip),
    isAuthor: false,
    purview: 0
  })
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
const currency = computed(() => props.currencyName || '金币')

function onTransferTap() {
  emit('tap-transfer', transfer.value)
}

const broken = ref(false)
const face = computed(() => (broken.value ? '' : props.peerAvatar))
watch(() => props.peerAvatar, () => { broken.value = false })
</script>

<template>
  <li class="ct-row" :class="{ 'ct-row--mine': mine, 'ct-row--tip': isTip }">
    <span v-if="isTip" class="ct-tip">{{ msg.text }}</span>
    <template v-else>
      <NuxtLink v-if="!mine && peerUid" class="ct-face ct-face--sm" :to="'/user/' + peerUid">
        <img
          v-if="face"
          :src="face"
          :alt="peerInitial"
          width="36"
          height="36"
          fetchpriority="high"
          @error="broken = true"
        />
        <span v-else class="ct-face__initial">{{ peerInitial }}</span>
      </NuxtLink>
      <div class="ct-bubble" :class="{ 'ct-bubble--wide': kind === 1 }">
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
              <span class="ct-pay__v">{{ transfer.amount || '—' }} {{ currency }}</span>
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
        <span class="ct-time">{{ stamp }}</span>
      </div>
    </template>
  </li>
</template>