import type { StarComment, StarPost, StarSpace, StarUser } from '~/types/starpro'
import type { FollowFeedItem } from '~/types/follow'
import { apiGet } from '../utils/upstream'
import { readAuthSession } from '../utils/session'
import { stripLockedText } from '../utils/lockedContent'

/** 单个来源最多往回取多少条；翻页时按 page * limit 扩大，避免第一页只看到某个来源。 */
const MAX_SOURCE_LIMIT = 80
const MAX_FOLLOWS = 50

interface FollowRow {
  touid?: number
  userJson?: StarUser
}

function actorOf(user: StarUser | undefined, uid: number): StarUser {
  return user || { uid, name: '用户', avatar: '', groupKey: '', isvip: 0, smrz: 0, lvrzName: '' }
}

export default defineEventHandler(async (event) => {
  const { token, user } = readAuthSession(event)
  if (!user?.uid) {
    throw createError({ statusCode: 401, statusMessage: '请先登录' })
  }

  const page = Math.max(1, Math.floor(Number(getQuery(event).page) || 1))
  const limit = Math.min(30, Math.max(1, Math.floor(Number(getQuery(event).limit) || 20)))
  const sourceLimit = Math.min(MAX_SOURCE_LIMIT, page * limit)

  const follows = await apiGet<FollowRow[]>('/SProUsers/followList', {
    uid: user.uid,
    page: 1,
    limit: MAX_FOLLOWS,
    token
  })
  if (follows.code !== 1) {
    return { code: 0, msg: follows.msg || '关注列表没取回来，待会儿再试', data: [], following: 0, hasMore: false }
  }

  const followed = [...new Set(
    (Array.isArray(follows.data) ? follows.data : [])
      .map((row) => Number(row?.touid || row?.userJson?.uid || 0))
      .filter((uid) => uid > 0)
  )].slice(0, MAX_FOLLOWS)

  if (!followed.length) {
    return { code: 1, data: [], following: 0, hasMore: false }
  }

  const sources = await Promise.all(followed.map(async (uid) => {
    const [posts, spaces, comments] = await Promise.all([
      apiGet<StarPost[]>('/SProForum/postList', {
        searchParams: JSON.stringify({ status: 1, authorId: uid }),
        limit: sourceLimit,
        page: 1,
        order: 'created',
        token
      }),
      apiGet<StarSpace[]>('/SProSpace/spaceList', {
        searchParams: JSON.stringify({ uid }),
        limit: sourceLimit,
        page: 1,
        order: 'created',
        token
      }),
      apiGet<StarComment[]>('/SProForum/postCommentList', {
        searchParams: JSON.stringify({ uid }),
        limit: sourceLimit,
        page: 1,
        token
      })
    ])
    return { uid, posts, spaces, comments }
  }))

  const items: FollowFeedItem[] = []
  for (const source of sources) {
    for (const post of Array.isArray(source.posts.data) ? source.posts.data : []) {
      const actor = actorOf(post.userJson, source.uid)
      post.text = stripLockedText(post.text || '')
      post.title = stripLockedText(post.title || '')
      items.push({
        key: `post-${post.id}`,
        kind: 'post',
        created: Number(post.created || 0),
        actor,
        post
      })
    }

    for (const space of Array.isArray(source.spaces.data) ? source.spaces.data : []) {
      // 关注流只展示对方公开动态，不把「仅自己可见」带出去
      if (Number(space.onlyMe || 0) === 1) continue
      const actor = actorOf(space.userJson, source.uid)
      space.text = stripLockedText(space.text || '')
      items.push({
        key: `space-${space.id}`,
        kind: 'space',
        created: Number(space.created || 0),
        actor,
        space
      })
    }

    for (const comment of Array.isArray(source.comments.data) ? source.comments.data : []) {
      if (Number(comment.status ?? 1) !== 1) continue
      const actor = actorOf(comment.userJson, source.uid)
      items.push({
        key: `comment-${comment.id}`,
        kind: 'comment',
        created: Number(comment.created || 0),
        actor,
        comment
      })
    }
  }

  const unique = [...new Map(items.filter((item) => item.created > 0).map((item) => [item.key, item])).values()]
  unique.sort((a, b) => b.created - a.created || a.key.localeCompare(b.key))

  const start = (page - 1) * limit
  const data = unique.slice(start, start + limit)
  return {
    code: 1,
    data,
    following: followed.length,
    hasMore: unique.length > start + limit
  }
})
