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

/** 密钥唯一定义在 nuxt.config `runtimeConfig.claimSecret`；缺了直接失败，不拿第二个默认值顶上。 */
function secret(): string {
  const value = String(useRuntimeConfig().claimSecret || '')
  if (!value) throw new Error('NUXT_CLAIM_SECRET 未配置')
  return value
}

export function claimSign(uid: number, actionKey: string) {
  const claimTs = Math.floor(Date.now() / 1000)
  const digest = createHash('md5').update(`${secret()}|${uid}|${actionKey}|${claimTs}`, 'utf8').digest('hex')
  return { claimTs, claimSign: digest }
}