<script setup lang="ts">
import type { Active, InlineKey } from '~/utils/editorDom'

defineProps<{ active: Active }>()
const emit = defineEmits<{
  remember: []
  inline: [key: InlineKey]
  block: [tag: string]
  size: [value: string]
  color: []
  exec: [command: string]
  lineHeight: [value: string]
  checklist: []
  clear: []
  divider: []
  code: []
  panel: [panel: 'image' | 'video' | 'music' | 'file' | 'link' | 'hide' | 'vip' | 'emoji' | 'mention' | 'color']
}>()

const BLOCK_OPTIONS = [
  { value: 'p', label: '正文' },
  { value: 'h1', label: '标题 1' },
  { value: 'h2', label: '标题 2' },
  { value: 'h3', label: '标题 3' },
  { value: 'h4', label: '标题 4' },
]

const SIZE_OPTIONS = [
  { value: '3', label: '默认字号' },
  { value: '2', label: '12px' },
  { value: '4', label: '18px' },
  { value: '5', label: '24px' },
]

const LINE_OPTIONS = [
  { value: '1.5', label: '行高 1.5' },
  { value: '1.8', label: '行高 1.8' },
  { value: '2', label: '行高 2' },
]

</script>

<template>
  <div class="ce__tools" role="toolbar" aria-label="正文格式">
    <div class="ce__tgroup">
      <button type="button" class="ce__t" :class="{ 'is-on': active.bold }" title="加粗" aria-label="加粗" @mousedown.prevent="emit('remember')" @click="emit('inline', 'bold')"><AppIcon name="bold" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.italic }" title="斜体" aria-label="斜体" @mousedown.prevent="emit('remember')" @click="emit('inline', 'italic')"><AppIcon name="italic" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.underline }" title="下划线" aria-label="下划线" @mousedown.prevent="emit('remember')" @click="emit('inline', 'underline')"><AppIcon name="underline" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.strike }" title="删除线" aria-label="删除线" @mousedown.prevent="emit('remember')" @click="emit('inline', 'strike')"><AppIcon name="strike" :size="16" /></button>
    </div>

    <span class="ce__sep" aria-hidden="true" />

    <div class="ce__tgroup">
      <AppSelect
        variant="compact"
        :model-value="active.block"
        :options="BLOCK_OPTIONS"
        aria-label="标题级别"
        @press="emit('remember')"
        @update:model-value="value => emit('block', String(value))"
      >
        <template #prefix><AppIcon name="heading" :size="14" /></template>
      </AppSelect>
      <AppSelect
        variant="compact"
        :model-value="active.size"
        :options="SIZE_OPTIONS"
        aria-label="字号"
        @press="emit('remember')"
        @update:model-value="value => emit('size', String(value))"
      >
        <template #prefix><AppIcon name="text-size" :size="14" /></template>
      </AppSelect>
    </div>

    <span class="ce__sep" aria-hidden="true" />

    <div class="ce__tgroup">
      <button type="button" class="ce__t" title="文字颜色" aria-label="文字颜色" @mousedown.prevent="emit('remember')" @click="emit('color')"><AppIcon name="palette" :size="16" /></button>
      <button type="button" class="ce__t" title="左对齐" aria-label="左对齐" @mousedown.prevent="emit('remember')" @click="emit('exec', 'justifyLeft')"><AppIcon name="align-left" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.align === 'center' }" title="居中" aria-label="居中" @mousedown.prevent="emit('remember')" @click="emit('exec', 'justifyCenter')"><AppIcon name="align-center" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.align === 'right' }" title="右对齐" aria-label="右对齐" @mousedown.prevent="emit('remember')" @click="emit('exec', 'justifyRight')"><AppIcon name="align-right" :size="16" /></button>
    </div>

    <span class="ce__sep" aria-hidden="true" />

    <div class="ce__tgroup">
      <button type="button" class="ce__t" :class="{ 'is-on': active.ul }" title="无序列表" aria-label="无序列表" @mousedown.prevent="emit('remember')" @click="emit('exec', 'insertUnorderedList')"><AppIcon name="list" :size="16" /></button>
      <button type="button" class="ce__t" :class="{ 'is-on': active.ol }" title="有序列表" aria-label="有序列表" @mousedown.prevent="emit('remember')" @click="emit('exec', 'insertOrderedList')"><AppIcon name="list-ordered" :size="16" /></button>
      <button type="button" class="ce__t" title="减少缩进" aria-label="减少缩进" @mousedown.prevent="emit('remember')" @click="emit('exec', 'outdent')"><AppIcon name="outdent" :size="16" /></button>
      <button type="button" class="ce__t" title="增加缩进" aria-label="增加缩进" @mousedown.prevent="emit('remember')" @click="emit('exec', 'indent')"><AppIcon name="indent" :size="16" /></button>
      <AppSelect
        variant="compact"
        :model-value="active.lineHeight"
        :options="LINE_OPTIONS"
        aria-label="行高"
        @press="emit('remember')"
        @update:model-value="value => emit('lineHeight', String(value))"
      >
        <template #prefix><AppIcon name="line-height" :size="14" /></template>
      </AppSelect>
      <button type="button" class="ce__t ce__t--label" title="检查清单" aria-label="检查清单" @mousedown.prevent="emit('remember')" @click="emit('checklist')"><AppIcon name="check-square" :size="15" /><span>清单</span></button>
    </div>

    <span class="ce__sep" aria-hidden="true" />

    <div class="ce__tgroup">
      <button type="button" class="ce__t" title="撤销" aria-label="撤销" @mousedown.prevent="emit('remember')" @click="emit('exec', 'undo')"><AppIcon name="undo" :size="16" /></button>
      <button type="button" class="ce__t" title="重做" aria-label="重做" @mousedown.prevent="emit('remember')" @click="emit('exec', 'redo')"><AppIcon name="redo" :size="16" /></button>
      <button type="button" class="ce__t" title="清除格式" aria-label="清除格式" @mousedown.prevent="emit('remember')" @click="emit('clear')"><AppIcon name="eraser" :size="16" /></button>
    </div>

    <div class="ce__tgroup ce__tgroup--insert">
      <span class="ce__grouplabel">插入</span>
      <button type="button" class="ce__t ce__t--label" title="插入图片" aria-label="插入图片" @mousedown.prevent="emit('remember')" @click="emit('panel', 'image')"><AppIcon name="image" :size="15" /><span>图片</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入视频" aria-label="插入视频" @mousedown.prevent="emit('remember')" @click="emit('panel', 'video')"><AppIcon name="video" :size="15" /><span>视频</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入音乐" aria-label="插入音乐" @mousedown.prevent="emit('remember')" @click="emit('panel', 'music')"><AppIcon name="music" :size="15" /><span>音乐</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入附件" aria-label="插入附件" @mousedown.prevent="emit('remember')" @click="emit('panel', 'file')"><AppIcon name="file" :size="15" /><span>附件</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入链接" aria-label="插入链接" @mousedown.prevent="emit('remember')" @click="emit('panel', 'link')"><AppIcon name="link" :size="15" /><span>链接</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入代码块" aria-label="插入代码块" @mousedown.prevent="emit('remember')" @click="emit('code')"><AppIcon name="code" :size="15" /><span>代码块</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入分割线" aria-label="插入分割线" @mousedown.prevent="emit('remember')" @click="emit('divider')"><AppIcon name="divider" :size="15" /><span>分割线</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入回复可见内容" aria-label="插入回复可见内容" @mousedown.prevent="emit('remember')" @click="emit('panel', 'hide')"><AppIcon name="eye" :size="15" /><span>回复可见</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入会员可见内容" aria-label="插入会员可见内容" @mousedown.prevent="emit('remember')" @click="emit('panel', 'vip')"><AppIcon name="crown" :size="15" /><span>会员可见</span></button>
      <button type="button" class="ce__t ce__t--label" title="提及用户" aria-label="提及用户" @mousedown.prevent="emit('remember')" @click="emit('panel', 'mention')"><span class="ce__glyph">@</span><span>提及</span></button>
      <button type="button" class="ce__t ce__t--label" title="表情" aria-label="表情" @mousedown.prevent="emit('remember')" @click="emit('panel', 'emoji')"><AppIcon name="smile" :size="15" /><span>表情</span></button>
    </div>
  </div>
</template>
