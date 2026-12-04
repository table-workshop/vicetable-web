/**
 * 全站主题：默认浅色，可在浅色/深色之间切换。
 *
 * - 服务端与客户端共用同一份 useState，SSR 首屏按 cookie 输出 data-theme，不闪。
 * - cookie 只保存一个主题名，不携带任何账号信息。
 * - 页面不直接写 data-theme；只通过 useTheme() 的 setTheme/toggleTheme。
 */
export type Theme = 'light' | 'dark'

const THEME_KEY = 'vt_theme'
const THEME_MAX_AGE = 60 * 60 * 24 * 365

function normalize(value: unknown): Theme {
  return value === 'dark' ? 'dark' : 'light'
}

export function useTheme() {
  const cookie = useCookie<Theme>(THEME_KEY, {
    default: () => 'light',
    maxAge: THEME_MAX_AGE,
    sameSite: 'lax',
    path: '/'
  })
  const theme = useState<Theme>('theme', () => normalize(cookie.value))
  const isDark = computed(() => theme.value === 'dark')

  function paint(next: Theme) {
    if (!import.meta.client) return
    document.documentElement.dataset.theme = next
  }

  function setTheme(next: Theme) {
    const value = normalize(next)
    theme.value = value
    cookie.value = value
    paint(value)
  }

  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  if (import.meta.client) {
    watch(theme, (value) => paint(value), { immediate: true })
  }

  return {
    theme: readonly(theme),
    isDark,
    setTheme,
    toggleTheme
  }
}
