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
  panel: [panel: 'image' | 'video' | 'music' | 'file' | 'link' | 'hide' | 'vip' | 'emoji' | 'mention' | 'color']
}>()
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
      <span class="ce__selectwrap">
        <AppIcon name="heading" :size="14" class="ce__selecticon" />
        <select class="ce__select ce__select--icon" aria-label="标题级别" :value="active.block" @mousedown="emit('remember')" @change="emit('block', ($event.target as HTMLSelectElement).value)">
          <option value="p">正文</option>
          <option value="h1">标题 1</option>
          <option value="h2">标题 2</option>
          <option value="h3">标题 3</option>
          <option value="h4">标题 4</option>
        </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
      </span>
      <span class="ce__selectwrap">
        <AppIcon name="text-size" :size="14" class="ce__selecticon" />
        <select class="ce__select ce__select--icon" aria-label="字号" :value="active.size" @mousedown="emit('remember')" @change="emit('size', ($event.target as HTMLSelectElement).value)">
          <option value="3">默认字号</option>
          <option value="2">12px</option>
          <option value="4">18px</option>
          <option value="5">24px</option>
        </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
      </span>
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
      <span class="ce__selectwrap">
        <AppIcon name="line-height" :size="14" class="ce__selecticon" />
        <select class="ce__select ce__select--icon" aria-label="行高" :value="active.lineHeight" @mousedown="emit('remember')" @change="emit('lineHeight', ($event.target as HTMLSelectElement).value)">
          <option value="1.5">行高 1.5</option>
          <option value="1.8">行高 1.8</option>
          <option value="2">行高 2</option>
        </select><AppIcon name="down" :size="12" class="ce__selectarrow" />
      </span>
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
      <button type="button" class="ce__t ce__t--label" title="插入分割线" aria-label="插入分割线" @mousedown.prevent="emit('remember')" @click="emit('divider')"><AppIcon name="divider" :size="15" /><span>分割线</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入回复可见内容" aria-label="插入回复可见内容" @mousedown.prevent="emit('remember')" @click="emit('panel', 'hide')"><AppIcon name="eye" :size="15" /><span>回复可见</span></button>
      <button type="button" class="ce__t ce__t--label" title="插入会员可见内容" aria-label="插入会员可见内容" @mousedown.prevent="emit('remember')" @click="emit('panel', 'vip')"><AppIcon name="crown" :size="15" /><span>会员可见</span></button>
      <button type="button" class="ce__t" title="提及用户" aria-label="提及用户" @mousedown.prevent="emit('remember')" @click="emit('panel', 'mention')"><span class="ce__glyph">@</span></button>
      <button type="button" class="ce__t" title="表情" aria-label="表情" @mousedown.prevent="emit('remember')" @click="emit('panel', 'emoji')"><AppIcon name="smile" :size="16" /></button>
    </div>
  </div>
</template>
