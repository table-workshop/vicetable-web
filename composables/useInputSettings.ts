/**
 * 输入偏好：回车发送、表情连续输入。
 *
 * 只存本机（App 也是本地存储，`utils/chatEnterSend.js` / `emojiContinuous.js`）：
 *  - `chatEnterToSend`：桌面默认开、触屏默认关（软键盘的「换行」键不给用户改行就是坑）；
 *  - `emojiContinuousInput`：默认关，选完一个表情收起面板，和 App 一致。
 *
 * SSR 读不到 localStorage，也拿不到 `matchMedia`，所以 `prefs` 在服务端为 null；
 * 页面/输入框在客户端 `hydrate()` 之后再渲染开关，避免水合前后不一致。
 */
export interface InputPrefs {
  enterToSend: boolean
  emojiStay: boolean
}

const KEY = 'vt-input-prefs'

function defaults(): InputPrefs {
  const coarse = import.meta.client
    && window.matchMedia('(hover: none), (pointer: coarse)').matches
  return { enterToSend: !coarse, emojiStay: false }
}

export function useInputSettings() {
  const prefs = useState<InputPrefs | null>('input-prefs', () => null)

  function hydrate() {
    if (!import.meta.client || prefs.value) return
    const base = defaults()
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<InputPrefs> | null
      prefs.value = saved && typeof saved === 'object' ? { ...base, ...saved } : base
    } catch {
      prefs.value = base
    }
  }

  function set(key: keyof InputPrefs, on: boolean) {
    hydrate()
    if (!import.meta.client) return
    const next = { ...(prefs.value ?? defaults()), [key]: on }
    prefs.value = next
    localStorage.setItem(KEY, JSON.stringify(next))
  }

  return {
    prefs: computed<InputPrefs>(() => prefs.value ?? defaults()),
    ready: computed(() => prefs.value !== null),
    hydrate,
    setEnterToSend: (on: boolean) => set('enterToSend', on),
    setEmojiStay: (on: boolean) => set('emojiStay', on)
  }
}