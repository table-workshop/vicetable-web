type UploadScene = 'chat' | 'comment' | 'profile' | 'post' | 'shop' | 'space'

type UploadOutcome = { url: string; error: string }

/** 上传失败提示按场景说人话，别到处复制同一段 413/415 处理 */
const FAIL_TEXT: Record<UploadScene, string> = {
  chat: '图片没传上去，换一张小一点的试试',
  comment: '图片没传上去，换一张小一点的试试',
  profile: '头像没传上去，换一张小一点的试试',
  post: '这张图没传上去，换一张小一点的试试',
  shop: '封面没传上去，换一张小一点的试试',
  space: '这张图没传上去，换一张小一点的试试'
}

/**
 * 上传一张图，返回上游给的 url。
 * 对齐 App `utils/upload.js`：form 里带 `file` 与 `scene`（chat/comment/profile/post 四处共用同一个接口）。
 * 上传路由对超大/格式不对/未登录会直接回 413/415/401（$fetch 抛异常），这里统一转成一句提示。
 */
export function useImageUpload() {
  async function upload(file: File, scene: UploadScene): Promise<UploadOutcome> {
    const form = new FormData()
    form.append('file', file)
    form.append('scene', scene)
    try {
      const res = await $fetch<{ code?: number; msg?: string; data?: { url?: string } }>('/api/upload', {
        method: 'POST',
        body: form
      })
      const url = String(res?.data?.url || '')
      if (res?.code === 1 && url) return { url, error: '' }
      return { url: '', error: res?.msg || FAIL_TEXT[scene] }
    } catch {
      return { url: '', error: FAIL_TEXT[scene] }
    }
  }

  return { upload }
}