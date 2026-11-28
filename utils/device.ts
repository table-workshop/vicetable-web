/**
 * 登录设备行的文案，对齐 App `utils/deviceHelper.js`：
 * 上游 `deviceList` 的 `loginType` 是 `password/api/phone/scan/remember` 这类代号，
 * 页面直接显示代号等于把接口值当文案（App 也是映射后才显示）。
 */
const LOGIN_TYPE: Record<string, string> = {
  password: '密码登录',
  api: '第三方登录',
  phone: '手机验证码登录',
  scan: '扫码登录',
  remember: '快捷登录',
}

export function loginTypeText(type?: string): string {
  return (type && LOGIN_TYPE[type]) || '未知方式'
}