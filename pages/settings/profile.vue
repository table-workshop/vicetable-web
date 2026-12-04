<template>
  <MeSubpage
    title="编辑资料"
    lead="名字、简介和性别保存后会立刻用在帖子、评论和主页上；头像和背景图选完就上传保存。"
    icon="settings"
    tone="violet"
    active="profile"
    :crumbs="crumbs"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink v-if="auth.user?.uid" class="mp-btn mp-btn--quiet" :to="`/user/${auth.user.uid}`">
        <AppIcon name="eye" :size="16" />
        查看主页
      </NuxtLink>
      <button class="mp-btn mp-btn--primary" type="button" :disabled="saving || !dirty" @click="save()">
        {{ saveLabel }}
      </button>
    </template>

    <MeSkeleton v-if="pending" :rows="3" />

    <MeEmpty
      v-else-if="failed"
      icon="lock"
      title="资料没有取到"
      lead="网络或登录状态可能有问题，重试一次试试。"
    >
      <template #actions>
        <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
      </template>
    </MeEmpty>

    <template v-else-if="loaded">
      <div class="mp-profile-top">
        <section class="mp-panel mp-profile-face">
          <ProfileFace :avatar="avatar" :name="name" :busy="uploading" @pick="uploadAvatar" />
        </section>
        <section class="mp-panel mp-profile-tip">
          <span class="mp-profile-tip__icon"><AppIcon name="user" :size="20" /></span>
          <h2>让别人记住你</h2>
          <p>清晰的头像和一句简介，能让帖子下面的互动更有温度。</p>
          <div class="mp-profile-tip__meta">
            <span>昵称 {{ name.length }}/10</span>
            <span>简介 {{ intro.length }}/200</span>
          </div>
        </section>
      </div>

      <ProfileBasics
        :name="name"
        :gender="gender"
        :bg="bg"
        :disabled="saving || uploading"
        @update:name="setName"
        @update:gender="setGender"
        @pick-bg="uploadBg"
      />

      <ProfileIntro :intro="intro" :over="introOverLines" :disabled="saving" @update:intro="setIntro" />

      <ProfileVerify :rows="verifyRows" />

      <div class="mp-savebar">
        <p>{{ note || (dirty ? '资料有改动，记得保存。' : '资料已保存。') }}</p>
        <button class="mp-btn mp-btn--primary" type="button" :disabled="saving || !dirty" @click="save()">
          {{ saveLabel }}
        </button>
      </div>
    </template>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="edit" :size="18" /></span>
        <h2>资料建议</h2>
        <p>昵称最多 10 个字且不能带空格；简介最多 200 字，超出 5 行会在保存时截取。</p>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="shield" :size="18" /></span>
        <h2>身份认证</h2>
        <p>实名认证和蓝V认证在单独页面提交，认证状态会同步到个人主页。</p>
        <NuxtLink class="mp-textlink" to="/me/identify">去认证 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import type { Gender } from '~/composables/useProfileEdit'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const edit = await useProfileEdit()
const { loaded, pending, failed, reload, saving, uploading, name, intro, gender, avatar, bg, dirty, introOverLines, verifyRows, note, save, uploadAvatar, uploadBg } = edit

const saveLabel = computed(() => (saving.value ? '保存中' : '保存'))
const route = useRoute()
const crumbs = computed(() => {
  if (route.query.from !== 'user') {
    return [{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '编辑资料' }]
  }
  return [
    { label: '首页', to: '/' },
    { label: '用户' },
    { label: userDisplayNameOr(auth.user), to: auth.user?.uid ? `/user/${auth.user.uid}` : '/me' },
    { label: '编辑资料' }
  ]
})

const stats = computed(() => [
  { label: '昵称长度', value: name.value.length, unit: '/10' },
  { label: '简介长度', value: intro.value.length, unit: '/200' },
  { label: '保存状态', value: dirty.value ? '待保存' : '已保存' },
])

function setName(value: string) {
  name.value = value
}

function setIntro(value: string) {
  intro.value = value
}

function setGender(value: Gender) {
  gender.value = value
}

onBeforeRouteLeave(() => {
  if (!dirty.value) return true
  return window.confirm('资料还没保存，确定离开吗？')
})

useHead(() => ({ title: '编辑资料 · ViceTable' }))
</script>
