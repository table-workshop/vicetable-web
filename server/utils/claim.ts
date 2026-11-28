/**
 * 领奖/签到签名（服务端版）。
 *
 * App 把 `CLAIM_SECRET` 打在客户端包里（`StarAPP源码/ViceTable/utils/taskClaimSign.js:8`），
 * 任何人都能拿它给任意 uid 签名。网页端只在服务端持有同一份密钥（`NUXT_CLAIM_SECRET`），
 * 浏览器只发「要领哪个任务」，签名由这里算——服务端换密钥时不用重新发前端包。
 */
import { createHash } from 'node:crypto'

export type ClaimKind = 'signin' | 'sectionSignin' | 'taskClaim'

export const CLAIM_KINDS: readonly ClaimKind[] = ['signin', 'sectionSignin', 'taskClaim']

/** 与后台 `taskSystemJson.system.claimSecret` 相同；App 端写死的也是这个值。 */
const FALLBACK_SECRET = '55wkHXpW8QsG6AVXN5T4'

export function claimSign(uid: number, actionKey: string) {
  const secret = String(useRuntimeConfig().claimSecret || FALLBACK_SECRET)
  const claimTs = Math.floor(Date.now() / 1000)
  const digest = createHash('md5').update(`${secret}|${uid}|${actionKey}|${claimTs}`, 'utf8').digest('hex')
  return { claimTs, claimSign: digest }
}