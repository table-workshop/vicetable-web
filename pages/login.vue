<template>
  <main>
    <section class="auth">
      <div class="container auth__inner">
        <div class="auth__copy">
          <h1>进来坐</h1>
          <p class="lead">用社区账号登录。发帖、回复、签到、上传，都认这一个身份。</p>
        </div>

        <form class="auth__form" novalidate @submit.prevent="submit">
          <div class="field">
            <label for="name">账号</label>
            <input id="name" v-model="name" name="name" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="password">密码</label>
            <input
              id="password"
              v-model="password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </div>

          <p v-if="error" class="auth__error" role="alert">{{ error }}</p>

          <button class="pill pill--fill" type="submit" :disabled="busy" :aria-busy="busy">
            <span>{{ busy ? '等' : '登录' }}</span>
          </button>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const name = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  if (!name.value.trim() || !password.value) {
    error.value = '账号和密码都要填'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const res = await $fetch<{ code: number; msg: string }>('/api/auth/login', {
      method: 'POST',
      body: { name: name.value.trim(), password: password.value }
    })
    if (res.code === 1) {
      await navigateTo('/')
      return
    }
    error.value = res.msg || '登录没有通过'
  } catch {
    error.value = '网络或反代出问题，稍后再试'
  } finally {
    busy.value = false
  }
}

useHead({ title: '登录 · ViceTable' })
</script>