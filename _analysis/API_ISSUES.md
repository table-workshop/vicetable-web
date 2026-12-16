# StarPro API 缺陷清单

本清单记录 **2026-12-01 实测确认** 的 StarPro API 问题，是项目长期保留的缺陷档案。每条都给出请求、返回或数据库结果；无法稳定复现的旧结论不列入。

> 维护约定：API 缺陷、原始证据与已排除结论都留在本文档中，不因前端代码清理而删除。前端实现变化只更新对应条目的「前端状态」，不代表上游 API 已修复。
>
> - 2026-12-01：逐条复测，确认下列 API 缺陷并排除无法复现的旧结论。
> - 2026-12-17：网页端完成代码审计；核对 #15 的临时桥接与 #23 的前端防护并补充当前状态，API 缺陷与实测记录保持不变。经运营明确允许的上游修复前临时桥接属于受保护的现行逻辑，不随常规清理删除。

测试入口：

- 直连：`https://gtaapi.tbwork.cn`
- 代理：`https://web.tbwork.cn/api`
- 测试账号：uid `2`（`TableWork`）、uid `19`（`3898930545`）

## 汇总

| # | 接口 | 已确认的缺陷 | 直接影响 |
|---|---|---|---|
| 1 | `SProChat/myChat` | 会话缓存不随新消息、已读状态失效 | 会话预览、未读数、最后消息长期是旧值 |
| 2 | `SProUsers/unreadNum` | 未读总数缓存不随新消息失效 | 新消息不增加角标，总数长期为 0 |
| 3 | `SProForum/userPurview` | 不传 `uid` 时返回站点第一个用户的任命 | 匿名或漏参请求拿到别人的权限数据 |
| 4 | `identify/identifyStatus` | 无鉴权即可查任意用户认证状态 | 任意人可枚举实名/企业认证结果 |
| 5 | `SProUsers/signOut` 等写接口 | 写操作接受 GET | 持有 token 的 GET 请求即可改变登录状态 |
| 6 | `upload/full` | token 同时放在 query 和 form 时误报未登录 | 标准 multipart 上传被拒绝 |
| 7 | `upload/full` | `.txt` 可上传并返回公开直链 | 任意文本可托管在图片域名下 |
| 8 | `systemStarPro/app` | 旧版应用接口，不适用于多应用 V2；App 仍用空旧 appKey 调用 | 客户端遗留调用，不是 API 缺陷 |
| 9 | `SProUsers/userStatus` | 缺少 `lvrz`、`lvrzName`、`smrz` | 认证/等级标识缺失 |
| 10 | `SProUsers/userStatus` | 缺少 `address` | 客户端拿不到收货地址 |
| 11 | `SProForum/postInfo` | 详情缺少 `sectionJson` | 详情页只能再查一次圈子 |
| 12 | `SProChat/msgSetRead` | 已读成功却返回 `code:0` | 客户端把成功当失败，状态与 UI 不一致 |
| 13 | `pay/payLogList` | 行内没有 `isAdd` | 收入/支出方向无法判断 |
| 14 | `SProForum/postList` | `status` 只支持 0/1，其他值被当作 1 | 状态 2 的帖子无法按状态查询 |
| 15 | `SProForum/postList` | 将 `@[uid]` 摘要成裸 `@uid` | 列表显示 `@19`，详情显示用户名 |
| 16 | `postList?order=replyTime` | 使用过期的 `replyTime`，无评论帖仍排前 | 「回复」页签出现假新回复 |
| 17 | `SProShop/shopInfo` | 商品不存在也返回默认实体，无统一外壳 | 无法区分「不存在」和「空商品」 |
| 18 | `SProShop/buyShop` | 不校验收货地址 | 无地址也能购买实体商品 |
| 19 | `SProChat/getPrivateChat` / `myChat` / `groupInfo` | 只能按 touid 换会话 id，不能按会话 id 取详情 | 老私聊深链接无法恢复，未读数/资料拿不到 |
| 20 | `SProSpace/addSpace` | 两种换行编码落库不一致 | 同样换行在库内出现 CRLF/LF 两种 |
| 21 | `SProSpace/editSpace` | 显式 `type=6` 返回「参数不正确」 | 分享类动态无法带类型保存 |

| 22 | `task/signin` 签名 | 客户端内置密钥可直接生成有效签名 | 领取/签到校验可被伪造 |
| 23 | `SProForum/postInfo` / `postList` | 会员/评论可见正文未按查看者身份裁剪 | 锁定内容仍可从接口和 SSR 响应中取得 |

> 第 8 条是多应用 V2 上线后对旧接口的误用，保留用于追溯，不计为 API 缺陷。

---

## 1. `SProChat/myChat` 会话缓存不随读写失效

**接口**：`GET SProChat/myChat?token=&limit=&page=&order=lastTime`

**Bug**

`myChat` 返回的是缓存快照。缓存建立后，数据库里的 `lastTime`、最后一条消息文本、未读数发生变化，接口仍然返回旧值；新消息和 `msgSetRead` 都不会让缓存失效。

**实测**

```text
数据库：
typecho_chat.id=16  lastTime=1796073515
typecho_chat_msg.id=114  text="@"

先请求一次 myChat，建立缓存。
再把 id=16 的 lastTime 改为 1796073999，id=114 的 text 改为 CACHE_PROBE。
连续请求 myChat 两次：
lastTime 仍是 1796073515
lastMsg.text 仍是 "@"
```

**影响**

- 会话列表的最后消息、最后时间和未读数长期停留在缓存建立时；
- 用户已经发了新消息，列表仍显示旧消息；
- 已读接口不会刷新会话行，未读角标可能一直不消失；
- 客户端只能在本地修正，刷新页面也无法恢复真实数据。

---

## 2. `SProUsers/unreadNum` 未读总数缓存不失效

**接口**：`GET SProUsers/unreadNum?token=`

**Bug**

向收件箱插入新的未读记录后，`unreadNum` 仍返回 `total:0`，并在响应里明确带有 `msg:"cache"`。

**实测**

```text
插入 typecho_inbox：
touid=2, isread=0, type=system, text=CACHE_PROBE

数据库确认：
select count(*) from typecho_inbox where touid=2 and isread=0;  -- 1

紧接着请求：
GET SProUsers/unreadNum?token=...
{"msg":"cache","code":1,"data":{"total":0,"system":0,"chat":0,...}}
```

**影响**

- 新私信、系统通知、@ 提醒不增加总未读；
- 用户看到 `0` 角标，实际收件箱有未读；
- 不同分类的未读数字和 `total` 可能互相矛盾。

---

## 3. `SProForum/userPurview` 缺省 `uid` 返回站点第一个用户的任命

**接口**：`GET SProForum/userPurview`

**Bug**

不传 `uid` 或匿名请求时，接口没有返回空数据，而是返回站点第一个用户（uid=2）的圈子任命。

**实测**

```text
GET /SProForum/userPurview
{"code":1,"data":[{"uid":2,"sectionId":2,"purview":5,"appointedBy":2,...}]}

GET /SProForum/userPurview?uid=2
同一组数据
```

**影响**

- 匿名请求即可拿到他人的圈子权限和任命人；
- 客户端漏传 `uid` 时，会把别人的权限当成当前用户的权限；
- 权限判断、管理入口可能因此显示错误。

---

## 4. `identify/identifyStatus` 无鉴权即可查询任意用户认证状态

**接口**：`GET identify/identifyStatus?uid=`

**Bug**

不携带 token 也能查询任意 uid 的实名认证和企业认证状态。

**实测**

```text
GET /identify/identifyStatus?uid=2
{"code":1,"data":{"identifyConsumer":1,"identifyCompany":1,...}}
```

**影响**

- 任意访问者可以批量枚举用户的实名、企业认证结果；
- 认证状态属于用户资料，接口没有做身份校验；
- 第三方可以据此判断账号是否为实名/企业账号。

---

## 5. 写操作允许 GET，URL 请求即可改变状态

**接口**：`GET SProUsers/signOut?token=`（同类写接口也接受 GET）

**Bug**

退出登录这类写操作可以通过 GET 完成，且没有 POST/CSRF 约束。

**实测**

```text
GET /SProUsers/signOut?token=...
{"msg":"退出成功","code":1}

随后用同一个 token：
GET /SProUsers/userStatus?token=...
{"msg":"用户未登录或Token验证失败","code":0}
```

**影响**

- 持有 token 的 GET 请求即可让用户退出；token 出现在 URL 时，链接、预取和日志都能直接复用；
- 浏览器预取、聊天预览也可能触发状态变更；
- 写操作没有方法层面的区分，审计时无法区分读请求和状态变更。

---

## 6. `upload/full` 两处同时带 token 时误报未登录

**接口**：`POST upload/full`

**Bug**

token 放在 query 时成功，放在 multipart form 时也成功；两处同时出现时返回「用户未登录或Token验证失败」。

**实测**

```text
query token + file  -> code:1，uploadId 68
form token  + file  -> code:1，uploadId 69
query + form 同时带 -> code:0，"用户未登录或Token验证失败"
```

**影响**

- 标准客户端同时在 URL 和表单里带 token 时，上传被错误拒绝；
- 上传组件无法判断 token 的唯一定位；
- 同一接口对 token 位置有三种不同结果。

---

## 7. `upload/full` 允许上传 `.txt` 并返回公开直链

**接口**：`POST upload/full`

**Bug**

扩展名白名单没有限制 `.txt`；文本文件上传成功并返回 `img.tbwork.cn` 的公开 URL。

**实测**

```text
上传 probe.txt（text/plain）：
{"code":1,"data":{
  "uploadId":70,
  "url":"https://img.tbwork.cn/upload/2026/12/1/a8ece5aa-b634-4cb4-830c-278eef45b60c.txt"
}}

上传 probe.svg：被拒绝
```

**影响**

- 任意文本内容可以托管在站点图片域名下；
- 公开直链可被用于投放非图片内容；
- 图片域名承载了与图片无关的文件类型。

---

## 8. `systemStarPro/app` 是旧版接口，不是多应用 V2 的配置入口

**接口**：`GET systemStarPro/app?key=`

**结论：不是 API bug。**

`systemStarPro/app` 属于旧版应用体系；后台实际启用的是多应用 V2，
key `NrhhpE5P` 登记在 `typecho_multi_app`，应由
`SProMultiApp/info?key=NrhhpE5P` 读取，而不是传给旧接口。

**实测**

```text
GET /SProMultiApp/info?key=NrhhpE5P
{"code":1,"data":{"name":"ViceTable","appKey":"NrhhpE5P","appSource":"v2",...}}

GET /systemStarPro/app?key=NrhhpE5P
{"code":0,"msg":"应用不存在或密钥错误"}

GET /systemStarPro/app?key=
{"code":0,"msg":"应用不存在或密钥错误"}
```

**真正的问题**

App `StarAPP源码/ViceTable/pages/user/register.vue:800` 的 `regConfig()`
仍调用 `getLegacyAppinfo()`，且 `utils/api.js:17` 的旧 `appKey` 为空，
`register.vue:804` 传的是 `getAppKey()`。因此请求变成
`systemStarPro/app?key=`，必然找不到应用。

这是 App 客户端的遗留调用，不是 API 缺陷；不应修改 API 或伪造 key 去适配。
多应用 V2 的配置读取应使用 `SProMultiApp/info`，注册开关仍使用
`SProUsers/regConfig`。

### 8.1 注册接口与当前运营开关（核对记录，非缺陷）

生产 `GET /api/SProUsers/regConfig` 返回：

```json
{"msg":"","code":1,"data":{"isPhone":0,"isEmail":0,"isInvite":0}}
```

当前邮箱验证、图形验证码、邀请码都是运营未开启，不是接口缺陷。
注册开关只以 `SProUsers/regConfig` 为准；`SProMultiApp/info` 只负责
多应用 V2 的站点/应用配置，不提供 `isEmail / isInvite / verifyLevel`。

| 接口 | 方法 | 用途 |
| --- | --- | --- |
| `SProUsers/regConfig` | GET | 读取注册开关，允许游客 |
| `SProUsers/userRegister` | POST | 提交账号、邮箱、密码等注册字段 |
| `SProUsers/RegSendCode` | GET | 邮箱验证开启后发送验证码 |
| `SProUsers/getKaptcha` | GET | 图形验证码开启后获取 JPEG |
| `SProUsers/userLogin` | POST | 注册成功后建立登录态 |

当前配置下，注册是直接注册：不发送邮箱验证码、不要求邀请码、不要求
图形验证码。`RegSendCode` 在 `isEmail=0` 时返回「邮箱验证已经关闭」，
这是按运营配置拒绝，不是发送失败。

App `pages/user/register.vue:800` 的 `regConfig()` 仍调用
`getLegacyAppinfo()`，且 `utils/api.js:17` 的旧 `appKey` 为空；
`register.vue:804` 传的是 `getAppKey()`，实际请求为
`systemStarPro/app?key=`。它现在仍能注册，只是因为 `isEmail`、`isInvite`、
`verifyLevel` 的默认值 `0` 恰好等于当前运营配置；开启任一开关后问题才会暴露。
App 应改用 `SProUsers/regConfig`，通用应用信息才使用
`SProMultiApp/info` + `getMultiAppKey()`。

网页端实现：

- `web/server/api/auth/register/config.get.ts`：读取 `SProUsers/regConfig`，失败不猜默认值；
- `web/server/api/auth/register/send-code.post.ts`：转发 `RegSendCode`，保留上游错误；
- `web/server/api/auth/register.post.ts`：提交 `userRegister`，仅 `code=1 && msg=注册成功` 后自动 `userLogin`、`fetchMe` 并写 httpOnly `vt_sess`；
- `web/pages/register.vue`：账号、邮箱、密码、确认密码、协议；按配置显示验证码和注册码；
- `web/pages/login.vue`：提供 `/register` 入口。

本地验证：`npm run typecheck`、`npm run build` 通过（`Σ 4.66 MB`）；
`/register` 在 1440 / 390 / 320 无横向溢出；空表单、非法账号、弱密码、
密码不一致、未勾选协议均有正确提示；`send-code` 在 `isEmail=0` 时返回
「邮箱验证已经关闭」，未伪造成功。没有创建生产测试账号，避免污染数据；
`getKaptcha` 当前未启用，未做实际图形验证码流程验证。

没有修改 `StarProApi.jar`，没有绕过任何验证码、邀请码或邮箱校验。

---

## 9. `SProUsers/userStatus` 缺少认证字段

**接口**：`GET SProUsers/userStatus?token=`

**Bug**

同一账号在 `userInfo` 中有 `lvrz`、`lvrzName`、`smrz`，`userStatus` 的 27 个键里没有这三个字段。

**实测**

```text
userStatus 的键：
uid, name, screenName, avatar, groupKey, experience, vip, isvip,
assets, fanNum, followNum, bantime, ...

同账号 userInfo：
lvrz: 1
lvrzName: "官方"
smrz: 1
```

**影响**

- 只调用 `userStatus` 的页面无法显示等级和实名标识；
- 同一用户在不同接口上的认证状态不一致；
- 客户端只能额外请求 `userInfo` 才能补齐字段。

---

## 10. `SProUsers/userStatus` 缺少 `address`

**接口**：`GET SProUsers/userStatus`、`GET SProUsers/userInfo`

**Bug**

账号在 `typecho_users` 中有 `address`、`phone` 字段，但 `userStatus` 和 `userInfo` 都不返回 `address`。

**实测**

```text
数据库：
uid=2, address=NULL, phone=NULL

userStatus 返回键：无 address
userInfo 返回键：无 address
```

**影响**

- 个人资料页无法回填收货地址；
- 下单页无法判断用户是否已设置地址；
- 客户端只能自己保存地址，无法与账号同步。

---

## 11. `SProForum/postInfo` 缺少 `sectionJson`

**接口**：`GET SProForum/postInfo?id=`

**Bug**

同一篇帖子在 `postList` 中带 `sectionJson`，在 `postInfo` 详情中不带。

**实测**

```text
postInfo?id=21
键：id, title, text, userJson, commentsNum, ...
没有 sectionJson

postList 中同一 id=21
sectionJson: { id: 2, name: "官方公告", ... }
```

**影响**

- 详情页只能再请求一次圈子接口才能显示所属圈子；
- 列表和详情返回的数据形状不一致；
- 深链接直接打开详情时没有圈子信息。

---

## 12. `SProChat/msgSetRead` 已读成功却返回 `code:0`

**接口**：`GET SProChat/msgSetRead?chatid=&token=`

**Bug**

正确参数是 `chatid`。调用后数据库里的收件人未读数从 3 变成 0，但响应是 `code:0`、`msg:"操作成功"`。

**实测**

```text
先设置 typecho_chat.id=16 的 otherUnRead=3
GET /SProChat/msgSetRead?chatid=16&token=...
{"msg":"操作成功","code":0}

再查数据库：
myUnRead=0, otherUnRead=0
```

**影响**

- 服务端已经清掉未读，客户端按 `code:1` 判断成功时会认为失败；
- 客户端可能保留未读角标，或重复调用；
- 返回码与实际状态变更相反，调用方无法可靠判断结果。

---

## 13. `pay/payLogList` 没有 `isAdd`，收支方向无法从行内判断

**接口**：`GET pay/payLogList?token=`

**Bug**

流水行只有 `subject`、`totalAmount` 等字段，没有 `isAdd`；收入显示为 `"25"`，支出显示为 `"-1"`，方向只能靠金额字符串的正负猜测。

**实测**

```text
data[0] = {"subject":"每日签到","totalAmount":"25",...}
data[1] = {"subject":"...","totalAmount":"-1",...}
两行都没有 isAdd 字段
```

**影响**

- 客户端无法稳定区分收入和支出；
- 金额为 0 或格式变化时方向判断失效；
- 流水列表的颜色、符号和统计容易显示错误。

---

## 14. `SProForum/postList` 的 `status` 只支持 0/1，其他值被当作 1

**接口**：`GET SProForum/postList?searchParams={"status":...}`

**Bug**

`status=0` 能返回 status=0 的 4 条记录，`status=1` 能返回 status=1 的 10 条记录；但 `status=2`、`status=99` 以及不传 status 都返回同一批 status=1 的帖子。临时把 id=21 改成 status=2 后，`status=2` 仍然不返回它。

**实测**

```text
数据库：
status=0 -> 4 条
status=1 -> 10 条

GET status=0 -> total 4, data 全是 status 0
GET status=1 -> total 10, data 全是 status 1
GET status=2 -> total 10, data 全是 status 1（没有 id=21）
GET status=99 -> total 10, data 全是 status 1

把 id=21 改成 status=2：
GET status=2 -> 9 条，全部 status 1，id=21 不在结果里
GET status=1 -> 9 条，全部 status 1
恢复 id=21 为 status=1
```

**影响**

- 状态 2 的帖子无法通过 `status=2` 查询；
- 调用方请求任意非 0/1 状态，拿到的是已发布帖子；
- 审核、下架、归档等依赖状态筛选的页面会显示错误数据。

---

## 15. `SProForum/postList` 把 `@[uid]` 降级成裸 `@uid`

**接口**：`GET SProForum/postList`、`GET SProForum/postInfo?id=`

**Bug**

同一篇帖子，`postInfo` 保留 `@[19]` 并返回 `mentions`；`postList` 的摘要把提及降级成裸 `@19`，也没有 `mentions`。

**实测**

```text
postInfo?id=21
text: "@[19]"
mentions: [{uid:19, displayName:"3898930545"}]

postList 中 id=21
text: "@19"
无 mentions
```

**影响**

- 列表摘要直接显示 `@19`，详情显示用户名；
- 列表无法按 uid 建立提及链接；
- 同一内容在列表和详情中呈现不一致。

**前端状态（2026-12-17）**

网页端保留经运营明确允许的上游修复前临时桥接，不随本次代码审计清理：

- `web/server/utils/mentionSummary.ts`：`restorePostListMentions()` 识别摘要中的裸 `@uid`，恢复成 `@[uid]`。
- `web/server/api/[...path].ts`：对 `SProForum/postList` 的 JSON 响应先执行锁定内容脱敏，再调用该桥接恢复提及协议；其他内容与 `postInfo` 不受影响。
- 列表页因此继续使用统一的提及协议渲染用户名与提及链接。本条 API 缺陷仍待 StarPro 修复；临时桥接只在上游修复并完成回归验证后按本条重新评估移除，常规代码清理不得删除。

---

## 16. `postList?order=replyTime` 使用过期 `replyTime`，无评论帖子仍排在回复页前面

**接口**：`GET SProForum/postList?order=replyTime`

**Bug**

`replyTime` 在评论删除后没有回退。没有现存评论的帖子仍保留历史评论时间，接口继续按这个时间排序。

**实测**

```text
postInfo?id=21
commentsNum=0
created=1796071494
replyTime=1796074228   // 比创建时间晚 45 分钟

postList?order=replyTime
id=21 排在第一位
```

**影响**

- 圈子「回复」页签出现从未被评论、或评论已删光的帖子；
- 这些帖子按旧时间排在有回复的帖子之前；
- 用户会以为它们有新回复，分页边界也会错位。

---

## 17. `SProShop/shopInfo` 没有统一外壳，商品不存在时返回默认实体

**接口**：`GET SProShop/shopInfo?key=`

**Bug**

商品不存在时没有返回错误或空值，而是返回只有 `lvrz`、`smrz`、`mentions` 的默认实体；同一控制器的 `shopList`、`isBuyShop`、`buyShop` 都有 `{code,msg,data}` 外壳。

**实测**

```text
GET /SProShop/shopInfo?key=99999
{"lvrz":0,"smrz":0,"mentions":[]}
```

**影响**

- 客户端按统一外壳解析时拿不到商品数据；
- 不存在的商品和空商品无法区分；
- 商品详情页可能显示一个没有 id、没有标题的默认对象。

---

## 18. `SProShop/buyShop` 不校验收货地址

**接口**：`GET SProShop/buyShop?sid=&token=`

**Bug**

购买实体商品时没有校验收货地址；买家地址为 NULL 也能下单成功，并写入订单/流水。

**实测**

```text
数据库：
uid=2, address=NULL, phone=NULL

测试商品 id=6，seller 改为 uid=19
GET /SProShop/buyShop?sid=6&token=...
{"msg":"购买成功","code":1}

数据库：
typecho_paylog 新增 pid=19/20（购买商品、出售商品收益）
typecho_userlog 新增 id=37（uid=2, cid=6, type=buy）
typecho_shop.sellNum 从 0 变成 1
```

App `pages/shop/orderpay.vue:401-408` 专门判断 `msg == "购买实体商品前，需要先设置收货地址"`，并跳转地址页；本地复现中服务端返回的是 `{"msg":"购买成功","code":1}`，没有触发这个分支。

**影响**

- 没有收货地址也能购买实体商品；
- 订单产生后没有可用地址，履约链路缺少必要信息；
- 客户端的地址拦截与服务端实际行为不一致。

---

## 19. 私聊会话没有按会话 id 取详情的接口，`groupInfo` 又拒绝私聊

**接口**：`GET SProChat/getPrivateChat?touid=`、`GET SProChat/myChat?id=`、`GET SProChat/groupInfo?id=`

**Bug**

`getPrivateChat` 只能按对方 uid 换回一个会话 id，不返回 `lastTime`、未读数、`userJson`；`myChat` 不接受 `id`/`chatid` 过滤，始终返回会话列表；`groupInfo` 对私聊返回 `code:0`、`群聊不存在`。

**实测**

```text
GET /SProChat/getPrivateChat?token=***&touid=19
{"msg":"","code":1,"data":16}

GET /SProChat/myChat?token=***&id=99999
{"total":1,"data":[{"id":16,"toid":2,"lastTime":1796073515,...}]}

GET /SProChat/groupInfo?id=16
{"msg":"群聊不存在","code":0}

id=16 是 uid=19 与 uid=2 的私聊会话
```

**影响**

- 不在 `myChat` 当前列表里的老私聊，打开 `/chat/{id}`、`/chat/{id}/info`、`/chat/{id}/history` 时拿不到会话资料；
- `getPrivateChat` 只能拿到 id，客户端还要回到 `myChat` 列表逐页找这一行；
- 私聊深链接刷新或分享后无法直接恢复；
- 客户端不能按会话 id 直接取最后消息、未读数和对方资料。

---

## 20. `SProSpace/addSpace` 对换行编码处理不一致

**接口**：`POST/GET SProSpace/addSpace`

**Bug**

同一个字段里，`||rn||` 落库为 CRLF（`0D 0A`），裸 `\n` 落库为 LF（`0A`）。接口没有把两种输入统一成同一种换行。

**实测**

```text
addSpace text="nl1||rn||nl2"
数据库 hex(text) = 6E6C310D0A6E6C32   // CRLF

addSpace text="nl3\nnl4"
数据库 hex(text) = 6E6C330A6E6C34       // LF
```

**影响**

- 相同视觉内容在库内出现两种换行；
- 编辑、比较、摘要和渲染结果可能不一致；
- 客户端按固定分隔符拆分时，遇到另一种换行会失效。

---

## 21. `SProSpace/editSpace` 不接受显式 `type=6`

**接口**：`POST/GET SProSpace/editSpace`

**Bug**

`addSpace` 可以创建 `type=6` 的动态；编辑同一条动态时，显式传 `type=6` 返回「参数不正确」。不传 `type` 才能保存。

**实测**

```text
addSpace type=6 -> code:1，数据库 id=9019 type=6

editSpace id=9019 type=6 -> {"msg":"参数不正确","code":0}
editSpace id=9019 不传 type -> {"msg":"编辑成功","code":1}
```

**影响**

- 分享类动态无法带类型保存；
- 客户端按新建/编辑对称传 `type=6` 时会直接失败；
- 同一字段在新建和编辑接口上的接受范围不一致。

---

## 22. `task/signin` 签名密钥内置在客户端，签名可伪造

**接口**：`POST task/signin`、`POST task/claim`

**Bug**

客户端源码 `utils/taskClaimSign.js:8` 内置 `CLAIM_SECRET`，`:17-20` 用它生成 `md5(secret|uid|actionKey|claimTs)`。服务端接受这个签名；用同一密钥生成的有效签名和伪造的随机签名返回不同结果。

**实测**

```text
App 源码：
CLAIM_SECRET = "55wkHXpW8QsG6AVXN5T4"

用 secret 生成 uid=2、actionKey=signin 的签名：
{"msg":"今天已经签到过了","code":0}   // 通过签名校验

随机 32 位签名：
{"msg":"领取校验失败","code":0}
不传签名：
{"msg":"领取校验失败","code":0}
```

**影响**

- 任何拿到客户端的人都能为自己的 token 生成任意 actionKey、任意时间的有效签名；
- 签名不再能证明请求来自官方客户端，领取/签到接口失去客户端鉴别能力；
- 限时和客户端完整性校验不再具备约束力。

---

## 23. `SProForum/postInfo` / `postList` 把会员/评论可见正文原样下发给所有客户端

**接口**：`SProForum/postInfo`、`SProForum/postList`（关注流同样受影响）

**Bug**

`[hide]...[/hide]`、`[vip]...[/vip]` 只在客户端渲染时被替换成提示语；API 不按查看者身份裁剪正文。未登录、非作者、非圈主、未评论、非会员的请求仍能拿到锁定块的完整 HTML。列表接口还会剥掉方括号，返回 `vip会员可见测试/vip` 这种旧协议，客户端摘要如果只处理带括号的格式，就会直接把正文显示出来。

**实测**

直接绕过网页 BFF 请求上游：

```bash
curl -H 'Host: gtaapi.tbwork.cn' \
  'https://gtaapi.tbwork.cn/SProForum/postInfo?id=23'
```

返回：

```html
<p>[hide]<br>回复可见测试<br>[/hide]</p>
<p>[vip]<br>会员可见测试<br>[/vip]</p>
```

未登录请求也返回同一段正文；`postList` 返回的摘要形式则是 `vip会员可见测试/vip`。

**影响**

- 网页/App 的隐藏只是界面遮罩，原文仍在响应、SSR hydration payload、分享/SEO 预览和抓包结果里；
- 列表摘要、搜索、关注流、详情页都可能成为泄露入口；
- 图片/视频字段是独立数组，不携带“属于哪个隐藏块”的信息，隐藏块内的媒体无法由客户端可靠裁剪。

**建议修复**

- 服务端按 token 解析查看者身份，在返回 `postInfo`/`postList` 前裁剪锁定块正文，只返回提示语或空标记；
- 同时裁掉锁定块对应的图片、视频、附件字段，或给媒体增加所属块标识；
- 网页端继续保留脱敏防护，但不能把前端或 BFF 的替换当作权限边界。

**前端临时防护（2026-12-17 核对保留）**

- `web/utils/richText.ts`：`richToText()` 统一脱敏，覆盖列表、搜索、SEO 摘要。
- `web/composables/usePostDetail.ts`：非授权用户的 `post.text`/`post.title` 在进入 SSR payload 前清空锁定块正文。
- `web/server/api/[...path].ts`、`web/server/api/follow-feed.get.ts`：`postList` 与关注流在 BFF 层统一脱敏。
- 以上仅为 API 修复前生效于网页端的缓解措施；App 仍需自行遮罩，直到 API 修复。

---

## 已排除的旧结论

以下旧条目在本次复测中无法成立，已从缺陷清单删除：

- `SProShop/addShop` 创建后 `status=0`：本次创建的商品 `status=1`，`shopList` 可见，`buyShop` 也能成功购买，旧结论无法复现。
- `postList` 完全不支持 `status`：`status=0` 和 `status=1` 都能正确筛选；实际问题是状态 2 及其他值被当作 1，已并入第 14 条。
- 联系我们、审核群、客服三个入口：本站还没有写这三个功能，属于运营未接入，不是 API 缺陷；相关旧条目已从缺陷清单删除。
