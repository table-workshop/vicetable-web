<template>
  <div class="pd__panel pd__reward">
    <p class="pd__panel-label">选一个金额</p>
    <div class="pd__tiers">
      <button
        v-for="n in tiers"
        :key="'t' + n"
        class="pd__tier"
        :class="{ 'is-on': num === n }"
        type="button"
        @click="emit('pick', n)"
      >
        {{ n }}
      </button>
    </div>
    <p v-if="fee" class="pd__panel-note">{{ fee }}</p>
    <p class="pd__panel-note">作者约到账 {{ receive }} {{ currencyName }}</p>
    <button class="pill pill--fill" type="button" :disabled="busy" @click="emit('send')">
      {{ sendLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  tiers: readonly number[]
  num: number
  fee: string
  receive: number
  currencyName: string
  busy: boolean
}>()

const emit = defineEmits<{ pick: [n: number]; send: [] }>()

const sendLabel = computed(() => (props.busy ? '处理中' : '立即打赏'))
</script>
