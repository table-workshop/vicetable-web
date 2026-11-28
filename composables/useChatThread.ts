/**
 * 会话详情（私聊 + 群聊）取数与动作，对齐 App `pages/chat/chat.vue` 的语义（不搬手势/键盘逻辑）。
 *
 * 接口实测（见 SESSION_MEMO「会话详情」）：
 *  - `SProChat/msgList{chatid,limit,page,forceRefresh}`：page 1 = 最新一页，data 按 created 正序，末条最新；
 *    翻页把旧页拼到前面并按 id 去重。
 *  - `SProChat/sendMsg`：文本 `{chatid,msg,type:0}`、图片 `{chatid,url,type:1}`、语音 `{chatid,url,type:2,duration}`。
 *    服务端会校验语音格式，浏览器侧不自造。
 *  - `SProChat/msgSetRead{chatid}` 回 `code:0` 但服务端确实标记已读（只报告不修）。
 *  - `SProChat/groupInfo{id}`：只认群聊（私聊回「群聊不存在」）——用 `code==1` 判定这条 chatid 是不是群，
 *    免得群聊被当成私聊、把「第一个发过言的成员」认成对端。
 */
import { useImageUpload } from '~/composables/useImageUpload'
import type { StarChat, StarChatMsg, StarUser } from '~/types/starpro'
import { MSG_MAX_LENGTH, transferClaimable, transferOf, type TransferPayload } from '~/utils/chatMsg'

const MSG_PAGE_SIZE = 20

interface MsgPage {
  code?: number
  msg?: string
  data?: StarChatMsg[]
  hasMore?: boolean
}

/** `groupInfo` 的 data：TypechoChat 行（chatName/pic/ban/uid=群主） */
interface ChatGroup {
  id?: number
  type?: number
  ban?: number
  chatName?: string
  name?: string
  pic?: string
  uid?: number
}

interface SendResult {
  code?: number
  msg?: string
  data?: { id?: number; created?: number; text?: string; url?: string; type?: number }
}

/**
 * 同步版：不 await `useAsyncData`，供消息面板里的内嵌会话用（异步 setup 会要求 Suspense）。
 * 页面用下面的 `useChatThread`（await 完再拿派生值）。
 */
export function useChatThreadCore(chatid: number, peerUid: number) {
  const bff = useBff()
  const auth = useAuth()
  const feedback = useFeedback()
  const uploader = useImageUpload()
  const appInfo = useAppInfo()

  // key 只带 chatid：带上 uid 会因为在服务端/客户端解析登录态的时刻不同而算出不同 key，
  // 首屏 hydration 拿不到同一份数据 → Vue 报 mismatch 并整棵重渲染。
  const pending = useAsyncData(
    'chat-' + chatid,
    async () => {
      const [list, info] = await Promise.all([
        bff.get<MsgPage>('/SProChat/msgList', {
          chatid,
          limit: MSG_PAGE_SIZE,
          page: 1,
          forceRefresh: 1
        }),
        // 群聊与私聊共用 msgList/sendMsg，只有这条接口能分辨：私聊回「群聊不存在」
        bff.get<{ code?: number; data?: ChatGroup }>('/SProChat/groupInfo', { id: chatid })
      ])
      const page = Array.isArray(list?.data) ? list.data : []
      const group = Number(info?.code) === 1 && info?.data ? info.data : null
      const base = { page, hasMore: Boolean(list?.hasMore), ok: Number(list?.code) === 1 }
      // 群聊没有「对端」：别再拿第一条别人的消息当会话对象，否则顶栏会挂着某个成员的资料
      if (group) return { ...base, followed: null, peer: null, peerUid: 0, group }
      // 对端 uid 以消息为准：URL 上的 uid 可能来自旧链接、也可能是服务端 myChat 的 toid
      //（那个字段是「我自己」）。消息里第一个不是我就发消息的人，才是这段会话的对方。
      const mine = Number(auth.user?.uid || 0)
      const fromMsgs = page.find((m) => Number(m.uid || 0) !== mine)?.uid
      const hint = Number(peerUid || 0)
      let peer = Number(fromMsgs || (hint && hint !== mine ? hint : 0))
      if (!peer) {
        // 深链进来又只有我一个人发过言时，从会话列表里认出对方（列表行的 userJson 才是对端）
        const rooms = await bff.get<{ data?: StarChat[] }>('/SProChat/myChat', {
          limit: 30,
          page: 1,
          order: 'lastTime'
        })
        const hit = (rooms?.data || []).find((c) => Number(c.id) === chatid)
        peer = Number(hit?.userJson?.uid || 0)
      }
      const [follow, user] = await Promise.all([
        peer ? bff.get<{ code?: number }>('/SProUsers/isFollow', { touid: peer }) : Promise.resolve(null),
        // userInfo 和其余接口一样是 { code, data } 信封，别直接当 StarUser 用（否则 peer 恒 null，
        // 顶栏就没名字、没头像、永远「离线」）
        peer ? bff.get<{ code?: number; data?: StarUser }>('/SProUsers/userInfo', { key: peer }) : Promise.resolve(null)
      ])
      return {
        ...base,
        followed: follow ? Number(follow.code) === 1 : null,
        peer: user?.data && user.data.uid ? user.data : null,
        peerUid: Number(user?.data?.uid || peer || 0),
        group: null
      }
    }
  )
  const { data } = pending

  /** 对端是谁以服务端为准：userInfo 没回来时，路由/行数据给的 peerUid 只是第二选择 */
  const resolvedPeerUid = computed(() => Number(data.value?.peerUid || peerUid || 0))

  const messages = ref<StarChatMsg[]>([])
  const hasMore = ref(false)
  const loadingOlder = ref(false)
  const sending = ref(false)
  const uploading = ref(false)
  const followed = ref<boolean | null>(null)
  const page = ref(1)
  /** 正在领取的那笔转账的单号：挡住连点 */
  const claimingId = ref('')

  function sortMessages() {
    messages.value.sort((a, b) => {
      const d = Number(a.created || 0) - Number(b.created || 0)
      return d !== 0 ? d : Number(a.id || 0) - Number(b.id || 0)
    })
  }

  /** 同一条消息的稳定标识：有 id 用 id，乐观消息用「时间 + 内容」兜（同一秒连发两条也不会被吞） */
  function keyOf(m: StarChatMsg) {
    return m.id ? 'i' + m.id : 'c' + m.created + ':' + String(m.text ?? m.url ?? '')
  }

  /** 合并一页：按 keyOf 去重 */
  function merge(incoming: StarChatMsg[], prepend: boolean) {
    const seen = new Set(messages.value.map(keyOf))
    const fresh = incoming.filter((m) => {
      const key = keyOf(m)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    messages.value = prepend ? fresh.concat(messages.value) : messages.value.concat(fresh)
    sortMessages()
  }

  function apply() {
    messages.value = [...(data.value?.page ?? [])]
    page.value = 1
    hasMore.value = Boolean(data.value?.hasMore)
    followed.value = data.value?.followed ?? null
    sortMessages()
  }

  watch(data, apply, { immediate: true })

  const peer = computed<StarUser | null>(() => data.value?.peer ?? null)
  const group = computed<ChatGroup | null>(() => data.value?.group ?? null)
  const isGroup = computed(() => Boolean(group.value))
  const groupName = computed(() => String(group.value?.chatName || group.value?.name || '群聊'))
  const groupAvatar = computed(() => String(group.value?.pic || ''))
  /** 群聊 `ban` = 全体禁言（管理员在 `/chat/{id}/info` 开关） */
  const groupBanned = computed(() => Number(group.value?.ban || 0) > 0)

  const notFollowed = computed(() => followed.value === false)
  const empty = computed(() => !messages.value.length)

  async function load(reset = true) {
    const res = await bff.get<MsgPage>('/SProChat/msgList', {
      chatid,
      limit: MSG_PAGE_SIZE,
      page: 1,
      forceRefresh: 1
    })
    if (!res || Number(res.code) !== 1) return
    if (reset) {
      messages.value = Array.isArray(res.data) ? res.data : []
      page.value = 1
      hasMore.value = Boolean(res.hasMore)
      sortMessages()
    } else {
      // 轮询拿的是第 1 页：它的 hasMore 只说明「还有更早的」，不能用来覆盖翻页进度，
      // 否则翻到底之后轮询一次又把「看更早的」按钮翻出来。
      merge(Array.isArray(res.data) ? res.data : [], false)
    }
  }

  /**
   * 往前翻一页旧消息。传了滚动容器就把位置锚住——
   * 旧消息是插在列表顶部的，不补偏移的话画面会往下跳一屏。
   */
  async function loadOlder(scroller?: HTMLElement | null) {
    if (loadingOlder.value || !hasMore.value) return
    loadingOlder.value = true
    const prevHeight = scroller?.scrollHeight || 0
    const prevTop = scroller?.scrollTop || 0
    try {
      const next = page.value + 1
      const res = await bff.get<MsgPage>('/SProChat/msgList', { chatid, limit: MSG_PAGE_SIZE, page: next })
      if (!res || Number(res.code) !== 1) return
      page.value = next
      merge(Array.isArray(res.data) ? res.data : [], true)
      hasMore.value = Boolean(res.hasMore)
    } finally {
      loadingOlder.value = false
      if (scroller) {
        await nextTick()
        scroller.scrollTop = scroller.scrollHeight - prevHeight + prevTop
      }
    }
  }

  async function setRead() {
    if (!auth.logged) return
    await bff.get('/SProChat/msgSetRead', { chatid })
  }

  function optimistic(msg: Partial<StarChatMsg>) {
    const local: StarChatMsg = {
      uid: Number(auth.user?.uid || 0),
      type: 0,
      created: Math.floor(Date.now() / 1000),
      ...msg
    }
    messages.value.push(local)
    sortMessages()
    return local
  }

  function drop(local: StarChatMsg) {
    const i = messages.value.indexOf(local)
    if (i >= 0) messages.value.splice(i, 1)
  }

  async function sendText(raw: string) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    // 不在这里 slice：两个输入框都有 maxlength，这里截断只会把 emoji 的代理对从中间劈开
    const text = String(raw || '')
    if (!text.trim() || sending.value) return false
    if (text.length > MSG_MAX_LENGTH) {
      feedback.note.value = `消息最多 ${MSG_MAX_LENGTH} 字`
      return false
    }
    sending.value = true
    feedback.note.value = ''
    const local = optimistic({ type: 0, text })
    try {
      const res = await bff.post<SendResult>('/SProChat/sendMsg', { chatid, msg: text, type: 0 })
      if (Number(res?.code) !== 1) {
        drop(local)
        feedback.note.value = res?.msg || '没发出去'
        return false
      }
      if (res?.data?.id) local.id = res.data.id
      if (res?.data?.created) local.created = res.data.created
      sortMessages()
      await load(false)
      return true
    } finally {
      sending.value = false
    }
  }

  /**
   * 转账：金额与备注先按 App 口径校验再发，校验不过就停在本地——
   * 上游只会回一句笼统的失败，用户看不出是「不是整数」还是「超出区间」。
   *  · 金额：`/^\d+$/` 的正整数，且落在 `chatTransferMin`～`chatTransferMax`（App utils/chatTransferSpark.js:validateTransferAmount）
   *  · 备注：最多 50 字（同上 validateTransferRemark）
   *  · 余额：`myAssets > 0 && amount > myAssets` 时报「余额不足」（App pages/chat/chat.vue:3441）
   */
  async function sendTransfer(rawAmount: string, remark: string) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    const text = String(rawAmount ?? '').trim()
    if (!/^\d+$/.test(text)) {
      feedback.note.value = '金额须为正整数'
      return false
    }
    const value = Number.parseInt(text, 10)
    const { min, max } = appInfo.transfer.value
    if (value < min || value > max) {
      feedback.note.value = `金额须在 ${min}～${max} 之间`
      return false
    }
    const remarkText = String(remark ?? '')
    if ([...remarkText].length > 50) {
      feedback.note.value = '备注最多 50 字'
      return false
    }
    const assets = Number(auth.user?.assets || 0)
    if (assets > 0 && value > assets) {
      feedback.note.value = '余额不足'
      return false
    }
    if (sending.value) return false
    sending.value = true
    feedback.note.value = ''
    try {
      const res = await bff.post<SendResult>('/SProChat/transferSend', {
        chatid,
        amount: value,
        remark: remarkText
      })
      if (Number(res?.code) !== 1) {
        feedback.note.value = res?.msg || '转账没成功'
        return false
      }
      await load(false)
      return true
    } finally {
      sending.value = false
    }
  }

  /** 把某笔转账的状态写回本地那条消息（App patchTransferStatus 的等价物） */
  function patchTransferStatus(transferId: string, status: number) {
    if (!transferId) return
    for (const msg of messages.value) {
      if (Number(msg.type) !== 5) continue
      const payload = transferOf(msg.text)
      if (payload.transferId !== transferId) continue
      msg.text = JSON.stringify({ ...payload, status })
    }
  }

  /** 收款方点「领取」：`SProChat/transferClaim{transferId}`（App pages/chat/chat.vue:3513） */
  async function claimTransfer(transferId: string) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    if (!transferId || claimingId.value) return false
    claimingId.value = transferId
    feedback.note.value = ''
    try {
      const res = await bff.post<{ code?: number; msg?: string }>('/SProChat/transferClaim', { transferId })
      if (Number(res?.code) !== 1) {
        feedback.note.value = res?.msg || '领取没成功'
        return false
      }
      patchTransferStatus(transferId, 1)
      feedback.note.value = '领取成功'
      // 领完余额变了，右上角的「我的」数字得跟着换
      await auth.refresh()
      return true
    } finally {
      claimingId.value = ''
    }
  }

  /** 非收款方或已结束的转账：点一下回源拿最新状态（App refreshTransferDetail 3570） */
  async function syncTransfer(transferId: string) {
    if (!transferId || !auth.logged) return
    const res = await bff.get<{ code?: number; data?: { status?: number } }>('/SProChat/transferDetail', {
      transferId
    })
    if (Number(res?.code) !== 1 || !res?.data) return
    // 这里不能用 Number.isNaN 挡：Number(null) 是 0，会把 null 状态当成「待领取」写回卡片
    if (res.data.status == null) return
    patchTransferStatus(transferId, Number(res.data.status))
  }

  /** 点转账卡片：能领就领，否则只是同步状态（App onTransferCardTap 3503） */
  async function tapTransfer(payload: TransferPayload) {
    if (transferClaimable(payload, Number(auth.user?.uid || 0))) return claimTransfer(payload.transferId)
    await syncTransfer(payload.transferId)
    return false
  }

  async function sendVoice(file: File, duration: number) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    if (uploading.value) return false
    uploading.value = true
    feedback.note.value = ''
    try {
      const { url, error } = await uploader.upload(file, 'chat')
      if (!url) {
        feedback.note.value = error || '语音没传上去'
        return false
      }
      // App pages/chat/chat.vue:4334-4375：语音消息 {chatid,url,type:2,duration,size}
      const sent = await bff.post<SendResult>('/SProChat/sendMsg', {
        chatid,
        url,
        type: 2,
        duration: Math.max(1, Math.round(duration)),
        size: file.size
      })
      if (Number(sent?.code) !== 1) {
        feedback.note.value = sent?.msg || '语音没发出去'
        return false
      }
      await load(false)
      return true
    } finally {
      uploading.value = false
    }
  }

  async function sendImage(file: File) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    if (uploading.value) return false
    uploading.value = true
    feedback.note.value = ''
    try {
      // 与 App utils/upload.js 的 UPLOAD_SCENE.CHAT 对齐
      const { url, error } = await uploader.upload(file, 'chat')
      if (!url) {
        feedback.note.value = error || '图片没传上去'
        return false
      }
      const sent = await bff.post<SendResult>('/SProChat/sendMsg', { chatid, url, type: 1 })
      if (Number(sent?.code) !== 1) {
        feedback.note.value = sent?.msg || '图片没发出去'
        return false
      }
      await load(false)
      return true
    } finally {
      uploading.value = false
    }
  }

  async function toggleFollow() {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return
    }
    const type = followed.value ? 0 : 1
    const target = resolvedPeerUid.value
    if (!target) {
      feedback.note.value = '拿不到对方是谁，刷新一下'
      return
    }
    const res = await bff.get<{ code?: number; msg?: string }>('/SProUsers/follow', { touid: target, type })
    if (Number(res?.code) === 1) {
      followed.value = type === 1
      feedback.note.value = type === 1 ? '关注上了' : '取消关注了'
    } else {
      feedback.note.value = res?.msg || '操作没成功'
    }
  }

  /**
   * 管理员删除单条消息（对齐 App chat.vue 的 toDeleteMsg → GET `SProChat/deleteMsg{msgid}`）。
   * 只给 administrator/editor 用；服务端才是权限边界，这里挡一下省得普通用户点了报错。
   */
  async function removeMessage(msg: StarChatMsg) {
    const msgid = Number(msg?.id || 0)
    if (!auth.isAdmin || !msgid) return
    feedback.note.value = ''
    const res = await bff.get<{ code?: number; msg?: string }>('/SProChat/deleteMsg', { msgid })
    if (Number(res?.code) !== 1) {
      feedback.note.value = res?.msg || '删除没成功'
      return
    }
    messages.value = messages.value.filter((item) => Number(item.id) !== msgid)
    feedback.note.value = res?.msg || '已删除'
    await load(false)
  }

  return {
    peerUid: resolvedPeerUid,
    peer,
    isGroup,
    groupName,
    groupAvatar,
    groupBanned,
    messages,
    hasMore,
    loadingOlder,
    sending,
    uploading,
    notFollowed,
    empty,
    load,
    loadOlder,
    setRead,
    sendText,
    sendImage,
    sendVoice,
    sendTransfer,
    claimTransfer,
    syncTransfer,
    tapTransfer,
    claimingId,
    toggleFollow,
    removeMessage,
    /** 数据落地后手动同步一次：SSR 里 watch 不会在 render 前 flush，不调用会渲染成空会话 */
    sync: apply,
    ready: pending,
    note: feedback.note
  }
}

/** 页面版：等首屏数据落地再返回（`<script setup>` 同步读 default 会拿到 null） */
export async function useChatThread(chatid: number, peerUid: number) {
  const core = useChatThreadCore(chatid, peerUid)
  await core.ready
  core.sync()
  return core
}
