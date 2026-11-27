<template>
  <main class="pe">
    <section class="pe-head">
      <div class="pe-head__bar">
        <p class="crumb">
          <NuxtLink to="/">首页</NuxtLink>
          <span aria-hidden="true">/</span>
          <NuxtLink to="/me">我的</NuxtLink>
          <span aria-hidden="true">/</span>
          <span>编辑资料</span>
        </p>
        <button class="pill pill--fill pe-save nowrap" type="button" :disabled="saving || !dirty" @click="submit">
          {{ saveLabel }}
        </button>
      </div>

      <p class="pe-lead">名字、简介、性别都会立刻用在帖子、评论和主页上；背景图和认证要单独的页，先留着。</p>

      <div class="pe-head__say">
        <ProfileFace :avatar="avatar" :name="name" :busy="uploading" @pick="uploadAvatar" />
        <h1 class="pe-title">修改资料</h1>
      </div>
    </section>

    <p v-if="pending" class="pe-note">正在取你的资料…</p>

    <p v-else-if="failed" class="pe-note">
      资料没取到。
      <button class="pill pill--quiet" type="button" @click="reload">再试一次</button>
    </p>

    <template v-else-if="loaded">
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

      <p v-if="note" class="pe-note pe-note--live">{{ note }}</p>
      <p v-else-if="dirty" class="pe-note">改了还没保存。</p>
    </template>
  </main>
</template>

<script setup lang="ts">
/**
 * 「编辑资料」页，对齐 App `pages/user/useredit.vue` 的 type=setInfo 分支：
 *  头像（上传即保存）／名字（≤10 字、不能有空格）／背景图（上传即保存）／性别（不展示/男/女）／
 *  简介（≤200 字、≤5 行）／实名认证与蓝V认证状态（入口链到 /me/identify）。
 * 取数与动作都在 `composables/useProfileEdit.ts`，界面拆在 `components/profile/*`。
 */
import type { Gender } from '~/composables/useProfileEdit'

definePageMeta({ middleware: 'auth' })

const edit = await useProfileEdit()
const { loaded, pending, failed, reload, saving, uploading, name, intro, gender, avatar, bg, dirty, introOverLines, verifyRows, note, save, uploadAvatar, uploadBg } = edit

const saveLabel = computed(() => (saving.value ? '保存中' : '保存'))

function setName(value: string) {
  name.value = value
}

function setIntro(value: string) {
  intro.value = value
}

function setGender(value: Gender) {
  gender.value = value
}

async function submit() {
  await save()
}

onBeforeRouteLeave(() => {
  if (!dirty.value) return true
  return window.confirm('资料还没保存，确定离开吗？')
})

useHead(() => ({ title: '修改资料 · ViceTable' }))
</script>
