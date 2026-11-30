/**
 * 关于页与法务页共用的站点身份：名称、运营主体、联系邮箱、备案号。
 * App 的 `utils/api.js` 把运营主体与邮箱写成构建常量；网页端没有这两个后台字段，
 * 这里集中保留同一份站点身份，避免每个静态页各写一遍。
 */
const SITE_COMPANY = 'Table Workshop工作室'
const SITE_EMAIL = '2893048435@qq.com'

export function useSiteIdentity() {
  const { app } = useAppInfo()
  const name = computed(() => String(app.value?.name || 'ViceTable'))
  const company = computed(() => String(app.value?.appSubject || '').trim() || SITE_COMPANY)
  const email = computed(() => SITE_EMAIL)
  const beian = computed(() => String(app.value?.appBeianNo || '').trim())
  const year = shanghaiYear()

  return { name, company, email, beian, year }
}
