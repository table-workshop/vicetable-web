<template>
  <div ref="root" class="rt" v-html="html" @click="onContentClick" />
</template>

<script setup lang="ts">
import hljs from 'highlight.js/lib/common'

const props = defineProps<{ html: string }>()

const root = ref<HTMLElement | null>(null)
const timers = new WeakMap<HTMLElement, number>()
const { open: openPreview } = useImagePreview()

function previewableImage(img: HTMLImageElement): boolean {
  return !img.classList.contains('ce-emoji')
    && !img.closest('[data-no-preview]')
    && Boolean(img.getAttribute('src'))
}

/** 正文里的图片统一交给全站灯箱，点击图片就地预览而不是跳转原图。 */
function onContentClick(ev: MouseEvent) {
  const target = ev.target as HTMLElement | null
  const img = target?.closest('img') as HTMLImageElement | null
  if (!img || !root.value?.contains(img) || !previewableImage(img)) return
  const images = Array.from(root.value.querySelectorAll('img')).filter(previewableImage)
  const index = images.indexOf(img)
  if (index < 0) return
  ev.preventDefault()
  ev.stopPropagation()
  openPreview(images.map(item => ({
    src: item.currentSrc || item.src || item.getAttribute('src') || '',
    alt: item.alt || ''
  })), index)
}

/** GitHub 代码块顶部显示的语言名；highlight.js 的正式名不够统一，这里按常见写法收口。 */
const LANGUAGE_NAMES: Record<string, string> = {
  bash: 'Shell',
  shell: 'Shell',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  css: 'CSS',
  diff: 'Diff',
  go: 'Go',
  graphql: 'GraphQL',
  html: 'HTML',
  ini: 'INI',
  java: 'Java',
  javascript: 'JavaScript',
  json: 'JSON',
  jsx: 'JSX',
  kotlin: 'Kotlin',
  less: 'Less',
  lua: 'Lua',
  makefile: 'Makefile',
  markdown: 'Markdown',
  objectivec: 'Objective-C',
  perl: 'Perl',
  php: 'PHP',
  plaintext: '纯文本',
  python: 'Python',
  r: 'R',
  ruby: 'Ruby',
  rust: 'Rust',
  scss: 'SCSS',
  sql: 'SQL',
  swift: 'Swift',
  typescript: 'TypeScript',
  tsx: 'TSX',
  vbnet: 'VB.NET',
  xml: 'HTML',
  yaml: 'YAML'
}

function codeText(pre: HTMLElement): string {
  const code = pre.querySelector('code') || pre
  const clone = code.cloneNode(true) as HTMLElement
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
  return (clone.textContent || '').replace(/\u200b/g, '').replace(/\n$/, '')
}

function explicitLanguage(pre: HTMLElement, code: HTMLElement): string {
  const fromData = pre.dataset.lang || pre.dataset.language || code.dataset.lang || ''
  const fromClass = Array.from(code.classList).find(name => name.startsWith('language-'))?.slice(9) || ''
  return String(fromData || fromClass).toLowerCase()
}

function languageName(language: string): string {
  return LANGUAGE_NAMES[language] || hljs.getLanguage(language)?.name || '代码'
}

/**
 * highlight.js 的通用自动识别会把 Python 判成 Ruby、SQL 判成 Shell。
 * 这里先按强特征判定（不猜短句），没有强特征再交给 highlightAuto 兜底。
 */
function detectLanguage(source: string): string {
  const text = source.trim()
  if (!text) return 'plaintext'

  if (/^[\[{]/.test(text) && /[\]}]$/.test(text)) {
    try {
      JSON.parse(text)
      return 'json'
    } catch {}
  }
  if (/^\s*<\?php\b/i.test(text)) return 'php'
  if (/^\s*<!doctype\s+html\b|<html\b|<head\b|<body\b|<\/[a-z][\w:-]*>/i.test(text)) return 'xml'
  if (/^\s*(select|with|insert|update|delete|create|alter|drop)\b/i.test(text)) return 'sql'
  if (/^\s*(def|class)\s+\w+[^\n]*:\s*$/m.test(text)
    && /^\s+(return|print|if|for|while|pass|raise|yield|[A-Za-z_]\w*\s*=)/m.test(text)) return 'python'
  if (/^\s*from\s+[\w.]+\s+import\s+/m.test(text) || /^\s*import\s+[\w.]+(?:\s+as\s+\w+)?\s*$/m.test(text)) return 'python'
  if (/^\s*package\s+\w+|^\s*func\s+\w+\s*\(/m.test(text) || /\bfmt\./.test(text)) return 'go'
  if (/^\s*(fn\s+\w+|use\s+[A-Za-z_]\w*::|impl\s+\w+)/m.test(text)) return 'rust'
  if (/^\s*using\s+System(?:\.|;)/m.test(text) || /Console\.WriteLine/.test(text)) return 'csharp'
  if (/^\s*(public|private|protected)\s+(?:static\s+)?(?:class|interface|void|String|int|boolean)\b/m.test(text)
    || /System\.out\./.test(text)) return 'java'
  if (/^\s*#include\b/m.test(text)) {
    return /\b(std::|cout|cin|template|namespace)\b|#include\s*<(iostream|vector|string|algorithm)>/.test(text) ? 'cpp' : 'c'
  }
  if (/^\s*(const|let|var|function|class|import|export|interface|type)\b/m.test(text) || /=>/.test(text)) {
    return /\b(interface|type\s+\w+\s*=|enum|implements|:\s*(?:string|number|boolean|void|unknown|any)\b|as\s+\w+)/m.test(text)
      ? 'typescript'
      : 'javascript'
  }
  if (/^\s*#!\/bin\/(?:ba|z|k)?sh\b/m.test(text)) return 'bash'
  if (/^\s*(echo|printf|export|set\s+-e|cd|ls|grep|awk|sed|curl|wget|git|npm|pnpm|yarn|docker|kubectl|chmod|chown)\b/m.test(text)) return 'bash'
  if (/^\s*[.#][\w-]+[^{]*\{/m.test(text) || /^\s*(color|background|display|margin|padding|font|border)\s*:/m.test(text)) return 'css'
  if (/^\s*[\w.-]+:\s+\S/m.test(text) && !/[;{}]/.test(text)) return 'yaml'
  if (/^\s*(def\s+\w+|class\s+\w+)|\bputs\s+|\bend\s*$/m.test(text)) return 'ruby'
  return ''
}

/**
 * GitHub 风格语法高亮：有语言标记就按标记高亮，没有就用 highlight.js 自动识别。
 * 代码块正文仍是 `<pre><code>`，只在展示层替换 innerHTML，不改变复制出来的纯文本。
 */
function highlightBlock(pre: HTMLElement): string {
  const code = (pre.querySelector('code') || pre) as HTMLElement
  const source = codeText(pre)
  if (!source.trim()) return 'plaintext'

  const requested = explicitLanguage(pre, code)
  let result: { value: string; language?: string; relevance?: number }
  let language = requested

  const detected = detectLanguage(source)
  if (requested && hljs.getLanguage(requested)) {
    result = hljs.highlight(source, { language: requested, ignoreIllegals: true })
  } else if (detected) {
    result = hljs.highlight(source, { language: detected, ignoreIllegals: true })
    language = detected
  } else {
    result = hljs.highlightAuto(source)
    language = result.language || 'plaintext'
    // 自动识别对短句/自然语言很容易误判；相关度太低时按纯文本展示，避免乱上色。
    if ((result.relevance || 0) < 2 && language !== 'plaintext') {
      result = hljs.highlight(source, { language: 'plaintext', ignoreIllegals: true })
      language = 'plaintext'
    }
  }

  code.innerHTML = result.value
  pre.classList.add('hljs')
  pre.dataset.language = language || 'plaintext'
  code.classList.add('hljs')
  return language || 'plaintext'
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
    const language = highlightBlock(pre)
    const wrapper = document.createElement('div')
    wrapper.className = 'rt-code'
    wrapper.dataset.language = language
    const bar = document.createElement('div')
    bar.className = 'rt-code__bar'
    const label = document.createElement('span')
    label.className = 'rt-code__label'
    label.textContent = languageName(language)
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
