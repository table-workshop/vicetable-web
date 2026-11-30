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
 * 对齐 App `utils/upload.js`：form 里带 `file` 与 `scene`，各业务场景共用同一个接口。
 * 上传路由对超大/格式不对/未登录会直接回 413/415/401（$fetch 抛异常），这里统一转成一句提示。
 */
export function useImageUpload() {
  const media = useMediaUpload()

  async function upload(file: File, scene: UploadScene): Promise<UploadOutcome> {
    const out = await media.upload(file, scene, { errorText: FAIL_TEXT[scene] })
    return { url: out.url, error: out.error }
  }

  return { upload }
}
