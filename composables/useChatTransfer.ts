/**
 * 会话里的转账：金额/备注/余额校验、发送、领取与状态回写。
 * 对齐 App `pages/chat/chat.vue:3441` 的三种校验、`:3503 onTransferCardTap`、`:3513 transferClaim`、
 * `:3570 refreshTransferDetail`，载荷形状见 `utils/chatMsg` 的 TransferPayload。
 *
 * 会话本身（取数、翻页、发文本/图片/语音）不在这里；`useChatThread` 只把消息列表、
 * `sending` 闸门与刷新回调交进来，转账与普通发送共用同一个闸门，避免两条并发写同一会话。
 */
import type { Ref } from 'vue'
import type { StarChatMsg } from '~/types/starpro'
import { transferClaimable, transferOf, type TransferPayload } from '~/utils/chatMsg'

/** transferSend / transferClaim 的信封：只读 code 与 msg */
interface TransferResult {
  code?: number
  msg?: string
}

export function useChatTransfer(opts: {
  chatid: number
  messages: Ref<StarChatMsg[]>
  sending: Ref<boolean>
  reload: () => Promise<unknown>
}) {
  const { chatid, messages, sending, reload } = opts
  const bff = useBff()
  const auth = useAuth()
  const feedback = useFeedback()
  const appInfo = useAppInfo()

  /** 正在领取的那笔转账的单号：挡住连点 */
  const claimingId = ref('')

  const loginHref = () => '/login?from=' + encodeURIComponent('/chat/' + chatid)

  /**
   * 金额与备注先按 App 口径校验再发，校验不过就停在本地——
   * 上游只会回一句笼统的失败，用户看不出是「不是整数」还是「超出区间」。
   *  · 金额：`/^\d+$/` 的正整数，且落在 `chatTransferMin`～`chatTransferMax`
   *  · 备注：最多 50 字（App validateTransferRemark）
   *  · 余额：`myAssets > 0 && amount > myAssets` 时报「余额不足」
   */
  async function sendTransfer(rawAmount: string, remark: string) {
    if (!auth.logged) {
      await navigateTo(loginHref())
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
      const res = await bff.post<TransferResult>('/SProChat/transferSend', {
        chatid,
        amount: value,
        remark: remarkText
      })
      if (Number(res?.code) !== 1) {
        feedback.note.value = res?.msg || '转账没成功'
        return false
      }
      await reload()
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
      await navigateTo(loginHref())
      return false
    }
    if (!transferId || claimingId.value) return false
    claimingId.value = transferId
    feedback.note.value = ''
    try {
      const res = await bff.post<TransferResult>('/SProChat/transferClaim', { transferId })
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

  return { claimingId, sendTransfer, claimTransfer, syncTransfer, tapTransfer }
}