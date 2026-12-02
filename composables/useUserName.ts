import type { StarProfile } from '~/types/starpro'

/**
 * 列表页只需要一个展示名时用这个，不要为了面包屑拉整页 `useUserSpace`。
 * 取不到就返回空串，调用方退回“用户”这一层，不编造名字。
 */
export async function useUserName(uid: number) {
  const bff = useBff()
  const { data } = await useAsyncData('user-name-' + uid, async () => {
    if (!uid) return ''
    const res = await bff.get<{ code: number; data?: StarProfile }>('/SProUsers/userInfo', { key: uid })
    return res?.code === 1 && res.data ? userDisplayNameOr(res.data) : ''
  })
  return data
}
