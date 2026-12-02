/**
 * 举报/反馈页只拿到来源路径，不再回查原页面数据。
 * 这里按路径前缀还原能确定的那几层，至少不会从商品、帖子、私聊里点进来还停在“首页”。
 */
export function reportTrail(from: unknown): { label: string; to?: string }[] {
  const path = typeof from === 'string' && from.startsWith('/') ? from : ''
  const home = { label: '首页', to: '/' }
  if (path.startsWith('/shop/')) {
    return [home, { label: '商城', to: '/shop' }, { label: '商品详情' }]
  }
  if (path.startsWith('/post/')) {
    return [home, { label: '圈子', to: '/sections' }, { label: '帖子' }]
  }
  if (path.startsWith('/space/')) {
    return [home, { label: '动态', to: '/moments' }, { label: '动态详情' }]
  }
  if (path.startsWith('/user/')) {
    return [home, { label: '用户' }]
  }
  if (path.startsWith('/chat/')) {
    return [home, { label: '消息', to: '/messages/inbox' }, { label: '会话' }]
  }
  if (path.startsWith('/section/')) {
    return [home, { label: '圈子', to: '/sections' }, { label: '圈子详情' }]
  }
  if (path.startsWith('/me')) {
    return [home, { label: '我的', to: '/me' }]
  }
  return [home]
}
