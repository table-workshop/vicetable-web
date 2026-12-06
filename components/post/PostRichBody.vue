<template>
  <div ref="root" class="rt" v-html="html" />
</template>

<script setup lang="ts">
const props = defineProps<{ html: string }>()

const root = ref<HTMLElement | null>(null)
const timers = new WeakMap<HTMLElement, number>()

function codeText(pre: HTMLElement): string {
  const code = pre.querySelector('code') || pre
  const clone = code.cloneNode(true) as HTMLElement
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
  return (clone.textContent || '').replace(/\u200b/g, '').replace(/\n$/, '')
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 非安全上下文/浏览器拒绝剪贴板权限时退回 textarea + execCommand。
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.left = '-9999px'
    document.body.appendChild(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }
}

function decorate(rootEl: HTMLElement) {
  rootEl.querySelectorAll<HTMLElement>('pre').forEach((pre) => {
    if (pre.closest('.rt-code')) return
    const wrapper = document.createElement('div')
    wrapper.className = 'rt-code'
    const bar = document.createElement('div')
    bar.className = 'rt-code__bar'
    const label = document.createElement('span')
    label.className = 'rt-code__label'
    label.textContent = '代码'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'rt-code__copy'
    button.setAttribute('aria-label', '复制代码')
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    icon.setAttribute('viewBox', '0 0 24 24')
    icon.setAttribute('aria-hidden', 'true')
    icon.innerHTML = '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"></path>'
    const wording = document.createElement('span')
    wording.className = 'rt-code__copytext'
    wording.textContent = '复制'
    button.append(icon, wording)
    button.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      void copyText(codeText(pre)).then((ok) => {
        const old = timers.get(button)
        if (old) window.clearTimeout(old)
        wording.textContent = ok ? '已复制' : '复制失败'
        button.classList.toggle('is-copied', ok)
        timers.set(button, window.setTimeout(() => {
          wording.textContent = '复制'
          button.classList.remove('is-copied')
        }, 1600))
      })
    })
    bar.append(label, button)
    pre.before(wrapper)
    wrapper.append(bar, pre)
  })
}

function enhance() {
  if (root.value) decorate(root.value)
}

onMounted(enhance)
watch(() => props.html, () => nextTick(enhance))
</script>
