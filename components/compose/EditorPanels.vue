<script setup lang="ts">
import { sameColor, type Active, type Panel } from '~/utils/editorDom'
import type { MentionUser } from '~/utils/mention'
import { OWO_GROUPS, owoItems, type OwoGroupKey } from '~/utils/owo'

const props = defineProps<{
  panel: Panel
  active: Active
  uploading: boolean
  mediaForm: {
    imageText: string
    videoUrl: string
    videoPoster: string
    musicUrl: string
    musicPoster: string
    musicName: string
    musicAuthor: string
    fileName: string
    fileUrl: string
    fileCode: string
    linkText: string
    linkUrl: string
  }
  hideForm: { hideText: string; vipText: string }
  emojiGroup: OwoGroupKey
}>()

const emit = defineEmits<{
  remember: []
  close: []
  externalImages: []
  images: [event: Event]
  videoFile: [event: Event]
  videoPoster: [event: Event]
  musicFile: [event: Event]
  musicPoster: [event: Event]
  file: [event: Event]
  insertVideo: []
  insertMusic: []
  insertFile: []
  insertLink: []
  insertHide: []
  insertVip: []
  color: [value: string, background?: boolean]
  insertEmoji: [item: { code: string; icon: string; text: string }]
  emojiGroup: [group: OwoGroupKey]
  mention: [users: MentionUser[]]
}>()

const imageInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const videoPosterInput = ref<HTMLInputElement | null>(null)
const musicInput = ref<HTMLInputElement | null>(null)
const musicPosterInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const emojiList = computed(() => owoItems(props.emojiGroup))
const colorOn = (color: string) => Boolean(props.active.color && sameColor(props.active.color, color))

const TITLES: Record<Panel, string> = {
  none: '',
  image: '图片',
  video: '视频',
  music: '音乐',
  file: '附件',
  link: '链接',
  hide: '回复可见',
  vip: '会员可见',
  color: '文字颜色',
  emoji: '表情',
  mention: '选择要提及的人'
}
</script>

<template>
  <div class="ce__panel">
    <div class="ce__panelhead">
      <strong>{{ TITLES[panel] }}</strong>
      <button type="button" class="ce__close" @click="emit('close')">关闭</button>
    </div>

    <template v-if="panel === 'image'">
      <div class="ce__row">
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="imageInput?.click()">{{ uploading ? '上传中…' : '上传图片' }}</button>
        <span class="ce__hint">也可在下方粘贴外链，一行一个</span>
      </div>
      <textarea v-model="mediaForm.imageText" class="ce__area" rows="3" placeholder="https://example.com/a.jpg" />
      <button type="button" class="pill pill--fill" @click="emit('externalImages')">插入外链图片</button>
      <input ref="imageInput" type="file" accept="image/*" multiple hidden @change="emit('images', $event)" />
    </template>

    <template v-else-if="panel === 'video'">
      <div class="ce__row">
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="videoInput?.click()">{{ uploading ? '上传中…' : '上传视频' }}</button>
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="videoPosterInput?.click()">上传封面</button>
        <span class="ce__hint">视频 10MB 内；上传后自动填链接和封面</span>
      </div>
      <label class="ce__field"><span>视频链接</span><input v-model="mediaForm.videoUrl" type="url" placeholder="https://…/video.mp4" /></label>
      <label class="ce__field"><span>封面</span><input v-model="mediaForm.videoPoster" type="url" placeholder="https://…/poster.jpg" /></label>
      <button type="button" class="pill pill--fill" @click="emit('insertVideo')">插入视频</button>
      <input ref="videoInput" type="file" accept="video/*" hidden @change="emit('videoFile', $event)" />
      <input ref="videoPosterInput" type="file" accept="image/*" hidden @change="emit('videoPoster', $event)" />
    </template>

    <template v-else-if="panel === 'music'">
      <div class="ce__row">
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="musicInput?.click()">{{ uploading ? '上传中…' : '上传音乐' }}</button>
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="musicPosterInput?.click()">上传封面</button>
        <span class="ce__hint">也可以直接填外链</span>
      </div>
      <label class="ce__field"><span>音频链接</span><input v-model="mediaForm.musicUrl" type="url" placeholder="https://…/audio.mp3" /></label>
      <label class="ce__field"><span>封面</span><input v-model="mediaForm.musicPoster" type="url" placeholder="https://…/cover.jpg" /></label>
      <label class="ce__field"><span>名称</span><input v-model="mediaForm.musicName" maxlength="60" placeholder="歌曲名" /></label>
      <label class="ce__field"><span>作者</span><input v-model="mediaForm.musicAuthor" maxlength="60" placeholder="歌手 / 作者" /></label>
      <button type="button" class="pill pill--fill" @click="emit('insertMusic')">插入音乐</button>
      <input ref="musicInput" type="file" accept="audio/*" hidden @change="emit('musicFile', $event)" />
      <input ref="musicPosterInput" type="file" accept="image/*" hidden @change="emit('musicPoster', $event)" />
    </template>

    <template v-else-if="panel === 'file'">
      <div class="ce__row">
        <button type="button" class="pill pill--quiet" :disabled="uploading" @click="fileInput?.click()">{{ uploading ? '上传中…' : '上传附件' }}</button>
        <span class="ce__hint">10MB 内，也可以直接填外链</span>
      </div>
      <label class="ce__field"><span>名称</span><input v-model="mediaForm.fileName" maxlength="60" placeholder="附件名称" /></label>
      <label class="ce__field"><span>附件链接</span><input v-model="mediaForm.fileUrl" type="url" placeholder="https://…/file.zip" /></label>
      <label class="ce__field"><span>提取码</span><input v-model="mediaForm.fileCode" maxlength="20" placeholder="没有就留空" /></label>
      <button type="button" class="pill pill--fill" @click="emit('insertFile')">插入附件</button>
      <input ref="fileInput" type="file" hidden @change="emit('file', $event)" />
    </template>

    <template v-else-if="panel === 'link'">
      <label class="ce__field"><span>文本</span><input v-model="mediaForm.linkText" maxlength="80" placeholder="显示的文字" /></label>
      <label class="ce__field"><span>链接</span><input v-model="mediaForm.linkUrl" type="url" placeholder="https://…" /></label>
      <button type="button" class="pill pill--fill" @click="emit('insertLink')">插入链接</button>
    </template>

    <template v-else-if="panel === 'hide'">
      <p class="ce__hint">评论后可见；插入后仍可继续编辑其中的文字。</p>
      <textarea v-model="hideForm.hideText" class="ce__area" rows="4" placeholder="想让评论后再看的内容" />
      <button type="button" class="pill pill--fill" @click="emit('insertHide')">插入回复可见内容</button>
    </template>

    <template v-else-if="panel === 'vip'">
      <p class="ce__hint">仅会员可见；插入后仍可继续编辑其中的文字。</p>
      <textarea v-model="hideForm.vipText" class="ce__area" rows="4" placeholder="只想给会员看的内容" />
      <button type="button" class="pill pill--fill" @click="emit('insertVip')">插入会员可见内容</button>
    </template>

    <template v-else-if="panel === 'color'">
      <div class="ce__colors">
        <button type="button" class="ce__color ce__color--auto" :class="{ 'is-on': !active.color }" title="默认颜色" aria-label="默认颜色" @mousedown.prevent="emit('remember')" @click="emit('color', '')" />
        <button v-for="color in ['#1a1a1a', '#1565c0', '#c62828', '#2e7d32', '#ef6c00', '#6a1b9a']" :key="color" type="button" class="ce__color" :class="{ 'is-on': colorOn(color) }" :style="{ background: color }" :aria-label="`文字颜色 ${color}`" @mousedown.prevent="emit('remember')" @click="emit('color', color)" />
      </div>
      <div class="ce__colors">
        <button v-for="color in ['#fff59d', '#b3e5fc', '#ffcdd2', '#c8e6c9', '#ffe0b2', '#e1bee7']" :key="color" type="button" class="ce__color" :style="{ background: color }" :aria-label="`背景颜色 ${color}`" @mousedown.prevent="emit('remember')" @click="emit('color', color, true)" />
      </div>
      <p class="ce__hint">第一个是默认颜色；上排改文字颜色，下排加背景色，均作用于当前选区。</p>
    </template>

    <template v-else-if="panel === 'emoji'">
      <div class="ce__tabs">
        <button v-for="group in OWO_GROUPS" :key="group.key" type="button" class="ce__tab" :class="{ 'is-on': emojiGroup === group.key }" @mousedown.prevent="emit('remember')" @click="emit('emojiGroup', group.key)">{{ group.label }}</button>
      </div>
      <div class="ce__emojis">
        <button v-for="item in emojiList" :key="item.code" type="button" class="ce__emoji" :title="item.text" @mousedown.prevent="emit('remember')" @click="emit('insertEmoji', item)">
          <img :src="item.icon" :alt="item.text" loading="lazy" />
        </button>
      </div>
    </template>

    <MentionPicker v-else-if="panel === 'mention'" @confirm="emit('mention', $event)" @close="emit('close')" />
  </div>
</template>
