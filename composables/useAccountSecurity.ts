/**
 * 账号信息、改密码与注销，对齐 App `pages/user/useredit.vue`（type=setSafe/setPw）：
 *  - 账号信息：`SProUsers/userStatus` 取 name/mail/phone，`SProUsers/userData` 取 systemBan；
 *  - 改密码：`SProUsers/changePassword{oldPassword,password}`（POST），成功后清登录态并回登录页；
 *  - 注销：`SProUsers/selfDelete`（GET），成功即进入注销审核、本地登录态失效。
 */
export interface AccountInfo {
  name: string
  mail: string
  phone: string
  /** -1 读取中 / 0 正常 / 1 有限制 / 2 注销中，App `useredit.vue:setSafe` 同口径 */
  systemBan: number
  loaded: boolean
}

export function useAccountSecurity() {
  const bff = useBff()
  const auth = useAuth()

  const account = ref<AccountInfo>({ name: '', mail: '', phone: '', systemBan: -1, loaded: false })
  const note = ref('')
  const busy = ref(false)

  /** App `useredit.vue:setSafe`：用户名/邮箱/手机号取 `userStatus`，账号状态取 `userData.systemBan` */
  async function loadAccount() {
    if (!auth.logged) return
    const [meRes, dataRes] = await Promise.all([
      bff.get<{ code: number; data?: { name?: string; mail?: string; phone?: string } }>('/SProUsers/userStatus'),
      bff.get<{ code: number; data?: { systemBan?: number } }>('/SProUsers/userData')
    ])
    if (meRes?.code !== 1) return
    const d = meRes.data
    account.value = {
      name: String(d?.name ?? auth.user?.name ?? ''),
      mail: String(d?.mail ?? ''),
      phone: String(d?.phone ?? ''),
      systemBan: Number(dataRes?.code === 1 ? dataRes.data?.systemBan ?? -1 : -1),
      loaded: true
    }
  }

  async function changePassword(oldPassword: string, password: string, repeat: string) {
    if (!oldPassword || !password || !repeat) {
      note.value = '三个输入框都要填'
      return false
    }
    if (password !== repeat) {
      note.value = '两次密码不一致'
      return false
    }
    busy.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProUsers/changePassword', {
        oldPassword,
        password
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '密码没改成，稍后再试'
        return false
      }
      // App 改完清本地登录态再回首页；网页端同样把服务端会话一起退掉
      await auth.logout()
      await navigateTo('/login?changed=1')
      return true
    } finally {
      busy.value = false
    }
  }

  /**
   * App `useredit.vue:selfDelete`：`SProUsers/selfDelete`（GET）→ 成功即账号进入注销审核，
   * 本地登录态一并清掉；跳转交给页面，先让用户看到结果提示。
   */
  async function deleteAccount() {
    if (busy.value) return { code: 0, msg: '' }
    busy.value = true
    note.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/selfDelete')
      if (res?.code === 1) await auth.logout()
      else note.value = res?.msg || '注销没提交上，稍后再试'
      return res
    } finally {
      busy.value = false
    }
  }

  return { account, note, busy, loadAccount, changePassword, deleteAccount }
}
