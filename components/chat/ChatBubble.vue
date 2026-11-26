<script setup lang="ts">
/**
 * 单条私聊消息气泡。对齐 App `pages/chat/chat.vue` 的模板分支：
 * 0 文本 / 1 图片 / 2 语音 / 4 系统提示（居中条，不进气泡）/ 5 转账 / 其它「暂不支持的消息」。
 * 管理员在群里才有的「删除/禁言」不在此实现（网页端不做群聊）。
 */
import type { StarChatMsg } from '~/types/starpro'
import { msgStamp } from '~/composables/useChatThread'
import { renderRich } from '~/utils/richText'

const props = defineProps<{
  msg: StarChatMsg
  mine: boolean
  peerUid: number
  peerAvatar: string
  peerInitial: string
}>()

const auth = useAuth()

const stamp = computed(() => msgStamp(Number(props.msg.created || 0)))
const isTip = computed(() => Number(props.msg.type) === 4)
const html = computed(() =>
  renderRich(String(props.msg.text || ''), {
    isComment: false,
    isVip: Boolean(auth.isVip.value),
    isAuthor: false,
    purview: 0
  })
)

const playable = computed(() => {
  const url = String(props.msg.url || '')
  return /\.(mp3|m4a|aac|wav|amr|ogg|webm)$/i.test(url.split('?')[0])
})

/** 转账消息的正文是 JSON（金额/备注），解析失败就原样展示 */
const transfer = computed(() => {
  const raw = String(props.msg.text || '')
  try {
    const v = JSON.parse(raw) as { amount?: number; remark?: string }
    if (v && typeof v === 'object') {
      return { amount: Number(v.amount || 0), remark: String(v.remark || '') }
    }
  } catch {
    /* 不是 JSON，走原文 */
  }
  return { amount: 0, remark: raw }
})

const broken = ref(false)
const face = computed(() => (broken.value ? '' : props.peerAvatar))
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
      <div class="ct-bubble" :class="{ 'ct-bubble--wide': msg.type === 1 }">
        <template v-if="msg.type === 0">
          <div class="ct-text" v-html="html" />
        </template>
        <template v-else-if="msg.type === 1">
          <a class="ct-shot" :href="msg.url" target="_blank" rel="noopener noreferrer">
            <img :src="msg.url" alt="图片消息" loading="lazy" />
          </a>
        </template>
        <template v-else-if="msg.type === 2">
          <span class="ct-voice">
            <span class="ct-voice__dur">{{ Number(msg.duration || 0) }}″</span>
            <audio v-if="playable" :src="msg.url" controls preload="none" />
            <span v-else class="ct-voice__no">这条语音暂时听不了</span>
          </span>
        </template>
        <template v-else-if="msg.type === 5">
          <span class="ct-pay">
            <span class="ct-pay__k">转账</span>
            <span class="ct-pay__v">{{ transfer.amount || '—' }}</span>
            <span v-if="transfer.remark" class="ct-pay__note">{{ transfer.remark }}</span>
          </span>
        </template>
        <template v-else>
          <span class="ct-unsupported">暂不支持的消息</span>
        </template>
        <span class="ct-time">{{ stamp }}</span>
      </div>
    </template>
  </li>
</template>
