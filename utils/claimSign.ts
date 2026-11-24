/**
 * 极简 MD5（UTF-8）——只为复刻 App 端的领奖/签到签名：
 *   claimSign = MD5(CLAIM_SECRET | uid | actionKey | claimTs)
 * 与 App 的 utils/taskClaimSign.js 完全一致（密钥取后台 taskSystem.system.claimSecret）。
 */

function toUtf8Bytes(str: string): number[] {
  const out: number[] = []
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i)
    if (c < 0x80) out.push(c)
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f))
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const d = str.charCodeAt(++i)
      c = 0x10000 + (((c & 0x3ff) << 10) | (d & 0x3ff))
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f))
    } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f))
  }
  return out
}

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]
const K: number[] = []
for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0)

export function md5(input: string): string {
  const bytes = toUtf8Bytes(input)
  const bitLen = bytes.length * 8
  bytes.push(0x80)
  while (bytes.length % 64 !== 56) bytes.push(0)
  for (let i = 0; i < 8; i++) bytes.push((i < 4 ? bitLen >>> (8 * i) : 0) & 0xff)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const M = new Array<number>(16)
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4
      M[i] = bytes[j] | (bytes[j + 1] << 8) | (bytes[j + 2] << 16) | (bytes[j + 3] << 24)
    }
    let A = a0
    let B = b0
    let C = c0
    let D = d0
    for (let i = 0; i < 64; i++) {
      let F: number
      let g: number
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      F = (F + A + K[i] + M[g]) >>> 0
      A = D
      D = C
      C = B
      B = (B + (((F << S[i]) | (F >>> (32 - S[i]))) >>> 0)) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const hex = (n: number) =>
    [0, 8, 16, 24].map((s) => (((n >>> s) & 0xff) + 0x100).toString(16).slice(1)).join('')
  return hex(a0) + hex(b0) + hex(c0) + hex(d0)
}

/**
 * 与 App `StarAPP源码/ViceTable/utils/taskClaimSign.js:8` 的 CLAIM_SECRET 逐字相同，
 * 也必须与后台 taskSystemJson.system.claimSecret 相同（当前服务端已启用校验，
 * 不一致会返回「领取凭证已过期，请重试」）。后台轮换密钥时同步改这一行。
 */
export const CLAIM_SECRET = '55wkHXpW8QsG6AVXN5T4'

export function buildClaimSign(uid: number | string, actionKey: string) {
  const claimTs = Math.floor(Date.now() / 1000)
  const claimSign = md5(`${CLAIM_SECRET}|${String(uid || '')}|${String(actionKey || '')}|${claimTs}`)
  return { claimTs, claimSign }
}