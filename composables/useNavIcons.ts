/**
 * 导航图标：后台 Sy_icon 的 name → 图片地址。
 * 后台没配图片时返回空串，由调用方退回内置 AppIcon。
 */
export interface NavIcon {
  name: string
  url: string
  link: string
}

export function useNavIcons() {
  const { data } = useAsyncData<NavIcon[]>('nav-icons', () => $fetch<NavIcon[]>('/api/nav-icons'), {
    default: () => []
  })

  const icons = computed(() => data.value || [])
  const byName = computed(() => new Map(icons.value.map((icon) => [icon.name, icon])))

  function iconFor(name: string): string {
    return byName.value.get(name)?.url || ''
  }

  return { icons, iconFor }
}
