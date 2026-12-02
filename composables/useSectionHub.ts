import type { StarComment, StarList, StarPost, StarSection, StarUser } from '~/types/starpro'
import type { StarSectionGroup } from '~/composables/useSectionList'

/** `SProForum/postList` 的一行；只保留 board 摘要需要的字段，避免整篇正文进 SSR payload */
interface LatestPostRow {
  id: number
  title: string
  section: number
  sectionLabel: string
  created: number
  commentsNum: number
  views: number
  userName: string
  avatar: string
  lvrz: number
  lvrzName: string
}

/** `SProForum/postCommentList` 的一行 */
interface ReplyRow {
  id: number
  text: string
  created: number
  topicId: number
  topicTitle: string
  section: number
  sectionLabel: string
  userName: string
  avatar: string
  lvrz: number
  lvrzName: string
}

/**
 * 圈子总览的数据层：成员、最新主题、近期回复和 section 索引。
 * 页面只保留 tab/搜索等交互状态，排版模板负责展示。
 */
export function useSectionHub() {
  const bff = useBff()
  const { ensure: ensureBadges, info: badgeInfo } = useUserBadges()
  const { groups, pending, note, load } = useSectionList()
  const sectionsReady = load()

  const members = useAsyncData('sections-new-members', async () => {
    type UserPage = StarList<StarUser> & { code?: number }
    const fetchUsers = (order: string, limit: number) =>
      bff.get<UserPage>('/SProUsers/userList', { limit, page: 1, order })
    let res = await fetchUsers('created', 6)
    // `created` 需要登录态；匿名访客退回公开的活跃用户列表，再按注册时间本地倒序。
    if (res?.code !== 1) res = await fetchUsers('active', 100)
    return { total: Number(res?.total) || 0, users: Array.isArray(res?.data) ? res.data : [] }
  })
  const memberData = members.data

  const totalUsers = computed<number | null>(() =>
    memberData.value ? Number(memberData.value.total) || 0 : null
  )
  const newMembers = computed(() =>
    [...(memberData.value?.users || [])]
      .sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
      .slice(0, 6)
  )

  const latest = useAsyncData('sections-latest-posts', async () => {
    const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1' }),
      limit: 100,
      page: 1,
      order: 'created'
    })
    if (res?.code !== 1) return []
    return res.data.map((post): LatestPostRow => ({
      id: Number(post.id),
      title: post.title,
      section: Number(post.section),
      sectionLabel: post.sectionJson?.name || '',
      created: Number(post.created || 0),
      commentsNum: Number(post.commentsNum || 0),
      views: Number(post.views || 0),
      userName: post.userJson?.name || '匿名',
      avatar: post.userJson?.avatar || '',
      lvrz: Number(post.userJson?.lvrz || 0),
      lvrzName: String(post.userJson?.lvrzName || '')
    }))
  })
  const latestPosts = latest.data

  const recentTopics = computed(() => (latestPosts.value || []).slice(0, 10))
  const hotTopics = computed(() =>
    [...(latestPosts.value || [])].sort((a, b) => b.views - a.views).slice(0, 5)
  )

  const replies = useAsyncData(
    'sections-recent-replies',
    async () => {
      const res = await bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
        searchParams: JSON.stringify({ status: '1' }),
        limit: 10,
        page: 1,
        order: 'created'
      })
      if (res?.code !== 1) return []
      const rows = res.data.filter((row) => Number(row.postJson?.id || 0) > 0)
      await ensureBadges(rows.map((row) => row.userJson?.uid || row.uid))
      return rows
        .map((row): ReplyRow => {
          const uid = row.userJson?.uid || row.uid
          const badge = badgeInfo(uid)
          return {
            id: Number(row.id),
            text:
              String(row.text || '')
                .replace(/@\[\d+\]/g, '')
                .replace(/\s+/g, ' ')
                .trim() || '[图片]',
            created: Number(row.created || 0),
            topicId: Number(row.postJson?.id || 0),
            topicTitle: String(row.postJson?.title || '原帖'),
            section: Number(row.postJson?.section || row.forumid || 0),
            sectionLabel: row.postJson?.sectionJson?.name || '',
            userName: row.userJson?.name || '匿名',
            avatar: row.userJson?.avatar || '',
            lvrz: Number(row.userJson?.lvrz ?? badge?.lvrz ?? 0),
            lvrzName: String(row.userJson?.lvrzName || badge?.lvrzName || '')
          }
        })
    }
  )
  const recentReplies = replies.data
  const repliesPending = replies.pending

  const latestById = computed(
    () => new Map((latestPosts.value || []).map((post) => [post.id, post]))
  )
  const latestBySection = computed(() => {
    const map = new Map<number, LatestPostRow>()
    for (const post of latestPosts.value || []) {
      if (!map.has(post.section)) map.set(post.section, post)
    }
    return map
  })

  function latestOf(section: StarSection): LatestPostRow | undefined {
    return latestBySection.value.get(Number(section.id))
  }

  function boardsOf(group: StarSectionGroup): StarSection[] {
    return group.subList.length ? group.subList : [group.parent]
  }

  const allSections = computed(() => groups.value.flatMap(boardsOf))
  const joinedCount = computed(
    () => allSections.value.filter((section) => Number(section.isFollow || 0) === 1).length
  )
  const totalSections = computed(() => allSections.value.length)
  const totalPosts = computed(() =>
    allSections.value.reduce((sum, section) => sum + Number(section.postNum || 0), 0)
  )

  const sectionNames = computed(() => {
    const map = new Map<number, string>()
    for (const group of groups.value) {
      map.set(Number(group.parent.id), group.parent.name)
      for (const sub of group.subList) map.set(Number(sub.id), sub.name)
    }
    return map
  })

  function sectionName(id: number): string {
    return sectionNames.value.get(Number(id)) || '圈子'
  }

  function sectionForReply(reply: ReplyRow): string {
    return (
      reply.sectionLabel ||
      latestById.value.get(reply.topicId)?.sectionLabel ||
      sectionName(reply.section)
    )
  }

  const ready = Promise.all([sectionsReady, members, latest, replies])

  return {
    ready,
    groups,
    pending,
    note,
    totalUsers,
    newMembers,
    recentTopics,
    hotTopics,
    recentReplies,
    repliesPending,
    latestOf,
    boardsOf,
    allSections,
    joinedCount,
    totalSections,
    totalPosts,
    sectionName,
    sectionForReply
  }
}
