import type { StarChat } from '~/types/starpro'

/** 消息抽屉的界面状态；不参与接口取数 */
export function useMessageDrawer() {
  /** 抽屉开合放在 useState，导航按钮与抽屉是两处 DOM，要共享同一份状态 */
  const open = useState<boolean>('msg-open', () => false)
  /** null = 会话列表；非 null = 面板里正在查看的会话详情 */
  const active = useState<StarChat | null>('msg-active', () => null)

  /** 在面板里打开某个会话（不跳页）；点「全屏」才进 /chat/{id} */
  function openChat(chat: StarChat) {
    active.value = chat
  }

  function back() {
    active.value = null
  }

  function close() {
    open.value = false
    // 再次打开应回到消息列表，不能把上次的 active 直接挂载并标成已读。
    active.value = null
  }

  function toggle() {
    if (open.value) {
      close()
      return
    }
    open.value = true
  }

  function reset() {
    open.value = false
    active.value = null
  }

  return { open, active, openChat, back, close, toggle, reset }
}
