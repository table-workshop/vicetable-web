import type { useChatThreadCore } from './useChatThread'

type ChatThread = ReturnType<typeof useChatThreadCore>

/**
 * 会话的发送动作：专属页与消息面板各挂一个 `ChatComposer`，回调只有这一份。
 * 发成功才把列表贴到底；失败返回 false，输入框把草稿留着。
 */
export function useChatSend(thread: ChatThread, toBottom: (force?: boolean) => void) {
  async function sendText(text: string) {
    const ok = await thread.sendText(text)
    if (ok) toBottom(true)
    return ok
  }

  async function sendImage(file: File) {
    const ok = await thread.sendImage(file)
    if (ok) toBottom(true)
    return ok
  }

  async function sendVoice(file: File, duration: number) {
    const ok = await thread.sendVoice(file, duration)
    if (ok) toBottom(true)
    return ok
  }

  async function sendTransfer(amount: string, remark: string) {
    const ok = await thread.sendTransfer(amount, remark)
    if (ok) toBottom(true)
    return ok
  }

  return { sendText, sendImage, sendVoice, sendTransfer }
}