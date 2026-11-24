export default defineEventHandler(async (event) => {
  const body = await readBody<{ name?: string; password?: string }>(event)
  const name = String(body?.name ?? '').trim()
  const password = String(body?.password ?? '')

  if (!name || !password) {
    return { code: 0, msg: '账号和密码都要填' }
  }

  const did = getCookie(event, 'vt_did') || 'web-' + Math.random().toString(36).slice(2, 10)
  setCookie(event, 'vt_did', did, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  })

  const payload = JSON.stringify({
    name,
    password,
    deviceId: did,
    deviceName: 'Web',
    deviceType: 'web'
  })

  const res = await fetch('https://gtaapi.tbwork.cn/SProUsers/userLogin', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      host: 'gtaapi.tbwork.cn'
    },
    body: new URLSearchParams({ params: payload }).toString()
  })

  const raw = await res.text()
  let json: { code?: number; msg?: string; data?: { token?: string; uid?: number } }
  try {
    json = JSON.parse(raw)
  } catch {
    return { code: 0, msg: '后端返回的不是 JSON，检查 /api 反代' }
  }

  if (json.code === 1 && json.data?.token) {
    setCookie(event, 'vt_token', json.data.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30
    })
    setCookie(event, 'vt_uid', String(json.data.uid ?? ''), {
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
      sameSite: 'lax'
    })
  }

  return { code: json.code ?? 0, msg: json.msg ?? '' }
})