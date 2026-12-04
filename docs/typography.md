# ViceTable 排版规范

这份规范是全站唯一的排版来源。页面、组件和新功能都从这里取字号、字重、行高和字体，不在业务 CSS 里另写一套。

## 1. 字体家族

全站只使用一套无衬线家族：

```css
--font-sans: "Inter", "Noto Sans SC", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif;
--font-display: var(--font-sans);
--font-body: var(--font-sans);
--font-ui: var(--font-sans);
```

- 拉丁字母和数字使用自托管的 Inter 变量字体，文件为 `public/fonts/inter-latin-var.woff2`。
- 中文字符按顺序回落到 Noto Sans SC、PingFang SC、HarmonyOS Sans SC、Microsoft YaHei。
- 只有代码、`kbd`、`pre` 使用 `--font-mono`；任何中文 UI 标签都不使用等宽字体。
- 不再使用第二套展示字体。标题和正文的差异由字号、字重和行高建立，不靠切换字体。

## 2. 语义字号

| Token | 桌面实际值 | 用途 |
| --- | --- | --- |
| `--text-micro` | 11px | 仅键帽等极短标记 |
| `--text-2xs` | 12px | 最小辅助文字、时间、状态、角标 |
| `--text-xs` | 13px | 标签、表头、元信息 |
| `--text-sm` | 14px | 紧凑正文、按钮、表单提示 |
| `--text-md` | 16px | 正文基线、输入框、评论 |
| `--text-lg` | 18px | 卡片标题、强调正文 |
| `--text-xl` | 22px | 小区块标题 |
| `--text-2xl` | 28px | 大数字、面板标题 |
| `--text-3xl` | 36px | 次级页面标题、强区块标题 |
| `--text-display-s` | 32–48px | 用户名、身份名 |
| `--text-display` | 40–64px | 主页面标题 |
| `--text-hero` | 64–92px | 仅首页品牌主标题 |

规范：

- 正文最小 16px；辅助文字最小 12px。除 `--text-micro` 外，不写小于 12px 的字号。
- 页面主标题统一使用 `--text-display`；只有首页品牌标题使用 `--text-hero`。
- 列表页、设置页等工具型页面标题使用 `--text-section`（26–36px），不抢主页面标题的层级。
- 卡片标题优先 `--text-lg`，区块标题优先 `--text-xl`，不使用 13px 充当区块标题。

## 3. 行高与字重

```css
--leading-tight: 1.12;   /* 大标题 */
--leading-snug: 1.35;    /* 按钮、标签 */
--leading-normal: 1.65;  /* 正文 */
--leading-relaxed: 1.8;  /* 长文阅读 */
```

- 正文 400，交互标签/表头 500–600，标题 700。
- 不再使用 800、650、680 等非标准字重；中文不依赖合成粗体。
- 大标题字距统一为 0；中文标题不使用负字距。仅数字展示、短英文标记可使用轻微字距。
- 不使用 `text-transform: uppercase` 作为装饰；英文标签保持原始大小写。

## 4. 颜色与可读性

- 正文使用 `--color-ink`；次级正文 `--color-ink-2`；辅助文字 `--color-muted`；弱提示 `--color-dim`。
- 正文对比度以 WCAG AA 为目标；不使用低对比灰色承载关键信息。
- 链接、按钮、标签的颜色只从语义 token 取，不在页面里写一次性颜色。

## 5. 使用方式

优先使用语义 token：

```css
.article-body {
  font-size: var(--text-md);
  line-height: var(--leading-normal);
  color: var(--color-ink-2);
}

.page-title {
  font-size: var(--text-display);
  line-height: 1.02;
  font-weight: var(--weight-bold);
  letter-spacing: 0;
}
```

不要在页面里写：

```css
font-size: 10px;
font-family: var(--font-mono);
text-transform: uppercase;
font-weight: 650;
```

新增页面时先复用 `--text-*`、`--leading-*`、`--weight-*`，确需新层级时先扩展 `00-tokens.css`，再在规范中登记。

## 6. 回归检查

- 桌面 1440、平板 1024/768、移动 390 各检查一次。
- 确认 `document.fonts.check('16px Inter')` 为 true，正文 computed font-family 以 Inter 开头。
- 确认没有小于 12px 的可见文本，页面无横向溢出。
- 确认主页面标题一致：首页 `--text-hero`，其余主页面 `--text-display`。
- 确认中文 UI 不再出现等宽字体，英文装饰性全大写已移除。
