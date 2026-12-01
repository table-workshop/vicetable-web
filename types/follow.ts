import type { StarComment, StarPost, StarSpace, StarUser } from './starpro'

export interface FollowFeedItemBase {
  /** 跨类型稳定唯一键：post-1 / space-2 / comment-3 */
  key: string
  created: number
  actor: StarUser
}

export interface FollowPostItem extends FollowFeedItemBase {
  kind: 'post'
  post: StarPost
}

export interface FollowSpaceItem extends FollowFeedItemBase {
  kind: 'space'
  space: StarSpace
}

export interface FollowCommentItem extends FollowFeedItemBase {
  kind: 'comment'
  comment: StarComment
}

export type FollowFeedItem = FollowPostItem | FollowSpaceItem | FollowCommentItem
