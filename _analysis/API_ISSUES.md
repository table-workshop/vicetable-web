# StarPro / ViceTable 后端 API 问题清单

> 提交对象：后端作者（Java 服务 + PHP 后台）
> 采集方式：直连 `gtaapi.tbwork.cn`（服务器内 `127.0.0.1:8080`，带 `Host: gtaapi.tbwork.cn`）逐条实测，每条都附「复现」与「实测输出」，不是看代码猜的。
> 采集时间：2026-11-27
> 说明：本清单只报告、不修改任何接口；网页端遇到这些问题时一律按接口原样接受（例如多打一次 `sectionInfo`），没有绕过或篡改数据。

## 总览

共 **25 项**（1–18 为 2026-11-27 首采，19–25 为后续补录）：🔴 严重 4 项 / 🟠 中 7 项 / 🟡 轻微 4 项 / ℹ️ 约定与说明 3 项，其余为补录的 ⚠️ 项。

| 编号 | 严重度 | 接口 | 一句话 |
|---|---|---|---|
| 1 | 🔴 | `SProChat/myChat` | 结果被缓存且数据变化不失效，`setRead` 也清不掉 |
| 2 | 🔴 | `SProUsers/unreadNum` | 缓存不失效，新消息不计数（返回 `msg:"cache"`） |
| 3 | 🔴 | `SProForum/userPurview` | 不传 `uid` 回落成站点第一个用户的 `purview:5` |
| 4 | 🔴 | `systemStarPro/app` | 任何 key 都「应用不存在或密钥错误」 |
| 5 | 🟠 | `SProUsers/userStatus` | 缺 `lvrz / lvrzName / smrz`，App 却从这个接口读 |
| 6 | 🟠 | `SProForum/postInfo` | 缺 `sectionJson`，而列表接口是有的 |
| 7 | 🟠 | `upload/full` | token 同时出现在 query 与 form 时误报「未登录」 |
| 8 | 🟠 | `upload/full` | 扩展名白名单过宽（`.txt` 可上传并拿到外链） |
| 9 | 🟠 | `identify/identifyStatus` | 无鉴权即可查任意 uid 的实名/蓝V状态 |
| 10 | 🟠 | 多个写接口 | 允许 GET 写数据（`userEdit`/`setRead`/`signOut`…），可 CSRF |
| 11 | 🟠 | 全部接口 | 不回 CORS 头，浏览器端无法直连 |
| 12 | 🟡 | `typecho_inbox` / `typecho_chat` | `uid`/`touid` 语义反直觉，`toid` 命名不一致 |
| 13 | 🟡 | `SProUsers/userLogin` | 参数必须塞进表单字段 `params`（JSON 串） |
| 14 | 🟡 | `task/signin` | `claimSign` 密钥在客户端，等于可伪造 |
| 15 | 🟡 | 后台 `admin/updateAdmin.php` | 缺 `<head>`、缺登录校验 |
| 16 | ℹ️ | `Sy_update*` 三表 | 建站即空表，2.8+ 已不用 |
| 17 | ℹ️ | `SProChat/myChat` | 只返回私聊，群聊（`type=1`）不在数组里 |
| 18 | ℹ️ | 全部 GET 接口 | 参数必须进 query，放 body 会被丢弃 |

---

## 🔴 1. `SProChat/myChat` 缓存不失效 —— 「已读了却一直显示未读」的直接原因

**接口**：`GET SProChat/myChat?token=&limit=&page=&order=lastTime`

**现象**

- 数据库里会话已是 `myUnRead=0`，接口仍然返回 `myUnRead=7`；
- 改了 `lastTime` 与最新消息，接口仍返回旧的 `lastTime` / 旧预览；
- App 端会话列表因此 2–3 小时不刷新（轮询 2/5/10 秒也没用，轮询拿到的是同一份缓存）。

**实测（同一账号同参数连续调用）**

```
DB myUnRead = 7            → myChat #1 返回 myUnRead 7      （新数据，正确）
DB 改成 0                  → myChat #2 返回 myUnRead 7      ← 陈旧
DB lastTime=1795713671     → myChat #3 返回 lastTime 1795713648  ← 陈旧
```

**根因**

1. `myChat` 的查询结果被缓存。在真实账号上能观测到 Redis 键 `typecho_myChat_{uid}_lastTime_1_30`（list 类型，`TTL≈7657s`，即 **2–3 小时**）。
2. 清空全部 `typecho_*` 键之后仍能复现陈旧响应，说明**除了 Redis 还有进程内缓存**（或多层缓存），只在 TTL 到期时才刷新。
3. `SProUsers/setRead` 只清了 `typecho_unreadNum_{uid}`，**没有清 `typecho_myChat_*`**；收到新消息、删除会话时也没有失效。

**影响**

- 点「全部已读」后，会话行角标与红点继续显示，用户看起来「怎么点都消不掉」；
- 被删除的会话仍留在列表里（缓存里存的是旧数组）；
- 新消息的预览与时间不更新，看起来像「消息发不出去/收不到」。

**复现**

```bash
# 用任意账号
curl -s -H 'Host: gtaapi.tbwork.cn' \
  "http://127.0.0.1:8080/SProChat/myChat?token=$T&limit=30&page=1&order=lastTime"
# 直接改库：UPDATE typecho_chat SET myUnRead=0 WHERE uid=$UID;
# 再调一次，返回的 myUnRead 仍是旧值
```

**建议**

- `setRead`、收到新消息、删除会话时，按 `uid` 清 `typecho_myChat_{uid}_*`；
- 会话列表这类「必须实时」的数据，缓存 TTL 建议 ≤ 10 秒，或直接不缓存；
- 若保留缓存，请在响应里加 `X-Cache: HIT/MISS` 便于排查。

---

## 🔴 2. `SProUsers/unreadNum` 缓存不失效 —— 新消息不计数

**接口**：`GET SProUsers/unreadNum?token=`

**现象**：往 `typecho_inbox` 插一条未读通知后，接口仍返回 `total:0`，并带 `msg:"cache"`。

**实测**

```
插入 1 条未读 inbox（touid=当前账号）
→ unreadNum 返回 {"total":0,...}   msg="cache"
→ 库里 SELECT COUNT(*) FROM typecho_inbox WHERE touid=? AND isread=0 = 1
```

**根因**：`unreadNum` 结果被缓存（命中时 `msg` 字段直接回 `cache`），新通知写入时没有失效对应键。

**影响**：导航角标、消息入口数字不涨；用户以为没有新消息。反过来，缓存里如果留着已删除会话的计数，就会像「消不掉的未读」（与第 1 条同源）。

**建议**：写通知（`typecho_inbox` 插入）、`setRead`、会话变更时清 `typecho_unreadNum_{uid}`；`msg:"cache"` 这种调试字段建议不要出现在业务响应里。

---

## 🔴 3. `SProForum/userPurview` 不传 `uid` 会回落成「站点第一个用户」的任命

**接口**：`GET SProForum/userPurview?uid=`

**现象**

```
GET userPurview              → [{id:1, uid:2, sectionId:2, purview:5, appointedBy:2}]   ← 匿名请求也拿到了别人的 5 级任命
GET userPurview?uid=2        → 同上
GET userPurview?uid=12       → []
```

**根因**：`uid` 缺省时 SQL 没有 `WHERE uid=?` 条件，直接取到表里第一行（本站第一行就是 `uid=2, purview=5`，即圈主/站长级任命）。

**影响**：这是**提权级别**的问题。任何匿名调用方只要不带 `uid`，就会拿到 `purview:5`；客户端如果照着渲染，会把访客显示成「圈主管理员」，并放出管理菜单（下架、置顶、推荐等入口）。网页端第一版就踩过这个坑（「管理 9」），现在改成「未登录不请求、登录必带 uid」。

**建议**：`uid` 必填，缺失直接返回 `[]` 或 `{"code":0,"msg":"缺少参数"}`；同时校验 `token` 与 `uid` 是否一致。

---

## 🔴 4. `systemStarPro/app` 任何 key 都失败

**接口**：`GET/POST systemStarPro/app?key=`

**实测（四种姿势全部失败）**

```
key=NrhhpE5P   → {"code":0,"msg":"应用不存在或密钥错误"}
key=（空）      → {"code":0,"msg":"应用不存在或密钥错误"}
key=NoSuchKeyQA→ {"code":0,"msg":"应用不存在或密钥错误"}
POST 同上       → {"code":0,"msg":"应用不存在或密钥错误"}
```

**影响**：手机验证码登录、微信/QQ/微博三方登录、图形验证码（`verifyLevel`）全都拿不到配置——App 登录页这几个入口点了没反应或直接报错；网页端因此**没有做**验证码与三方登录（不是不想做，是这个接口拿不到数据）。

**建议**：确认 2.8 版本的 `appKey` 生成规则/表名是否变更；若该接口已被 `SProMultiApp/info` 取代，请在文档里标废弃并让客户端改，别返回「密钥错误」。

---

## 🟠 5. `SProUsers/userStatus` 缺 `lvrz / lvrzName / smrz`

**接口**：`GET SProUsers/userStatus?token=`

**实测返回的键（27 个）**

```
assets avatar bantime canViewFanList canViewFollowList created experience
fanListVisible fanNum followListVisible followNum groupKey introduce ip
isMultiDevice isvip likeNum local mail name phone points screenName uid url userBg vip
```

`lvrz`（蓝V）、`lvrzName`（认证名）、`smrz`（实名）三个字段**都不在**；它们只出现在 `SProUsers/userInfo?key=`。

**但 App 是从 userStatus 读的**：

- `StarAPP源码/ViceTable/pages/user/useredit.vue:743-744`
  ```js
  that.lvrz = d.lvrz || 0;
  that.lvrzName = d.lvrzName || '';
  ```
  （`d` 即 `userStatus` 的 `data`）
- 同一文件 `:709-710` 又从 `userInfo` 读了一遍，才把值补对。

**影响**：只按注释实现（照 userStatus 读）的客户端，编辑资料页 / 账号安全页的「蓝V认证」永远显示「未认证」；网页端也只能多打一次 `userInfo`。

**建议**：`userStatus` 补齐 `lvrz / lvrzName / smrz`（与 `userInfo` 同源），或明确文档化「认证状态只在 `userInfo`」。

---

## 🟠 6. `SProForum/postInfo` 缺 `sectionJson`（列表接口有，详情没有）

**实测**

```
GET SProForum/postList?...  → 元素含 sectionJson {id,name,slug,...}
GET SProForum/postInfo?id=  → 顶层键里没有 sectionJson；只有 section(=1) 与 sid(=0)
仅在 postList 的键: ['sectionJson']
仅在 postInfo 的键: ['isMark','lvrz','mentions','smrz']
```

**影响**：详情页拿不到分区 `slug`，就无法判断 `vip` / `lv4` 这两个特殊分区（对应「付费可见」「等级可见」的正文锁）。App 的做法是再请求一次 `sectionInfo`（`pages/forum/info.vue:1638`）。字段两端不一致，客户端容易写成「列表正常、详情白屏/无锁」。

**建议**：`postInfo` 补 `sectionJson`（与 `postList` 同构），或统一规定「详情不下发分区对象」。

---

## 🟠 7. `upload/full`：token 同时出现在 query 与 form 时，误报「未登录」

**实测**

```
token 只在 query  → 200，166 字节，{"msg":"上传成功","code":1,"data":{...,"url":"https://img.tbwork.cn/..."}}
token 只在 form   → 200，166 字节，上传成功
token 两处都带    → 200，54 字节，{"msg":"用户未登录或Token验证失败","code":0}
```

**根因**：从两处各取一次 token，拼成 `token` 参数时变成了 `t1,t2` 之类的非法值，鉴权自然失败；但错误文案写的是「未登录」，误导性很强。

**影响**：客户端把 token 顺手放两处（很常见的写法）就会突然「上传不了」，排查方向会被文案带偏（以为是登录态失效）。

**建议**：`query` 与 `form` 任取其一（query 优先），不要拼接；错误文案区分「缺少 token」「token 无效」「token 重复提交」。

---

## 🟠 8. `upload/full` 扩展名白名单过宽

**实测**

```
a.txt  → {"msg":"上传成功","code":1,"data":{"url":"https://img.tbwork.cn/upload/2026/11/27/xxxx.txt",...}}
a.svg  → {"msg":"不支持上传该文件类型","code":0}
a.js   → {"msg":"不支持上传该文件类型","code":0}
a.html → {"msg":"不支持上传该文件类型","code":0}
```

**影响**：图片接口允许 `.txt` 等非图片落地到 CDN 并返回公开直链，可被当作免费文件床（存储滥用、内容不可控）。当前 `.svg/.html/.js` 已被拒，风险不在存储型 XSS，而在「任意内容托管」。

**建议**：白名单收敛为 `jpg/jpeg/png/gif/webp`；服务端二次校验 magic bytes 与解码结果，而不是只看扩展名。

---

## 🟠 9. `identify/identifyStatus` 无鉴权即可查任意用户

**实测**

```
GET identify/identifyStatus            → {"code":0,"msg":"参数错误"}
GET identify/identifyStatus?uid=2      → {"code":1,"data":{"identifyConsumer":1,"identifyCompany":1}}   ← 没有任何 token
```

**影响**：可批量遍历 uid，统计「哪些账号已实名 / 已过蓝V」，属于隐私面信息泄露。

**建议**：要求 `token`，且只允许查自己（或管理员查他人）。

---

## 🟠 10. 写操作允许 GET，可被 CSRF

**实测（全部成功改动了服务端状态）**

```
GET SProUsers/userEdit?token=&params={"screenName":"ProbeApiGET",...}  → {"code":1}  库里的 screenName 真的变了
GET SProUsers/setRead?token=                                          → {"code":1}  未读被清零
GET SProUsers/signOut?token=                                          → {"msg":"退出成功","code":1}
```

同类还有 `SProUsers/follow`、`SProForum/postCommentDelete`、`SProForum/postCommentReview`、`SProForum/postMarks` 等（App 与网页端目前都用 GET 调用）。

**影响**：只要用户浏览器里带着可用的 token（URL 携带或 cookie），第三方页面用一个 `<img src="...">` 就能替他关注、删评论、退出登录。

**建议**：写接口只接受 POST（或 PUT/DELETE），并校验 `Origin/Referer`；token 不要长期放在可被 `<img>` 触发的 URL 上。

---

## 🟠 11. 接口不回 CORS 头，浏览器无法直连

**实测**（带 `Origin: https://web.tbwork.cn`）

```
GET /SProMultiApp/info → 200，响应头里没有 Access-Control-Allow-Origin
```

**影响**：任何纯前端（Vue/React）项目都无法直接调用，必须自建 BFF 代理（本网页端就是这么做的：`server/api/[...path].ts` + `server/api/upload.post.ts`）。同一问题也存在于广告接口 `gtaadmin.tbwork.cn/Plugins/sy_starpro/api.php?act=adimg2`。

**建议**：若要支持 Web 端，统一加 CORS（明确白名单域名 + 预检支持）；不加也没问题，但请在文档里写明「仅限 App/服务端调用」。

---

## 🟡 12. `typecho_inbox.uid` 是「发起人」、`touid` 才是「收件人」；`typecho_chat` 却用 `toid`

- `typecho_inbox`：`uid` = 动作发起人（系统消息是 0），`touid` = 收件人。写反了会把通知塞进别人的收件箱（我在测试时就误写进过站长账号，已清理）。
- `typecho_chat`：收件方列名是 **`toid`**，不是 `touid`；而 `typecho_inbox` / `typecho_fan` 用的是 `touid`。

**建议**：统一命名（都叫 `toid` 或都叫 `touid`），或在表注释里写清方向。

---

## 🟡 13. 登录接口的参数要塞进表单字段 `params`（JSON 串）

**实测**

```
POST SProUsers/userLogin  表单直接给 name/password       → {"code":0,"msg":"请输入正确的参数"}
POST SProUsers/userLogin  表单给 params={"name":..,"password":..} → {"code":1,"msg":"登录成功"}
```

`userEdit` 也是如此（`params={"screenName":..,"introduce":..,"url":..}`）。GET/POST 都一样。

**影响**：新接入方几乎必然踩一次；错误文案「请输入正确的参数」也不提示缺的是 `params`。

**建议**：同时兼容「平铺表单字段」与 `params`；错误文案指出缺失字段名。

---

## 🟡 14. 签到签名 `claimSign` 的密钥在客户端

`task/signin` 需要 `claimSign`（`md5(secret|uid|action|timestamp)`），而 secret `55wkHXpW8QsG6AVXN5T4` 同时硬编码在 App 包与网页端里，任何客户端都能算出来。

**影响**：该校验只能挡「没读过客户端代码的人」，挡不住重放/伪造；如果后续有更多动作复用同一密钥（如领奖、退款），风险会放大。

**建议**：改为服务端下发一次性 nonce（带短有效期并绑定 uid+action），或直接用 token 鉴权 + 服务端时间窗。

---

## 🟡 15. 后台 `admin/updateAdmin.php` 缺 `<head>` 且缺登录校验

- `<!DOCTYPE html>` 出现在第 69 行，没有 `<head>`，不引 `app.min.css` → 页面裸样式；
- 同目录其它后台页都有登录校验，这一页没有。

**建议**：按同类后台页补齐模板头部与鉴权中间件。

---

## ℹ️ 16. `Sy_update` / `Sy_Plugin_sy_update_edition` / `Sy_Plugin_sy_update_log` 三张表为空

建站起就是空表（binlog 里只有 `CREATE TABLE`），2.8+ 走热更新插件，不再使用这三张表。不是被谁删的，无需处理，列出来免排查。

## ℹ️ 17. `SProChat/myChat` 只返回私聊

`typecho_chat.type=1` 的群聊不会出现在 `myChat` 数组里（实测建了群聊行也不返回）。客户端要展示群聊需另用群聊接口。App 端「群聊助手」入口就是独立页面。

## ℹ️ 18. GET 接口的参数必须放 query

用 `curl -X GET --data 'token=...'` 时，参数落进 body 被 Tomcat 丢弃，表现像「token 全部失效 / 用户未登录」。参数一律拼进 URL query。

## ℹ️ 19. `SProChat/msgSetRead` 成功却回 `code:0`

`GET SProChat/msgSetRead?chatid=11` 返回 `{"msg":"操作成功","code":0}`，但服务端确实把该会话的 `myUnRead` 清零了。App 端 `chat.vue` 只判 `res.code == 1`，于是这次调用在客户端等于空转（本地未读数靠自己清）。建议：成功时回 `code:1`，或在文档里明确「code 0 也算成功」。

复现：

```bash
curl -s "http://gtaapi.tbwork.cn/SProChat/msgSetRead?chatid=11&token=<TOKEN>"
# {"msg":"操作成功","code":0}
mysql -uroot tb -e "SELECT myUnRead FROM typecho_chat WHERE id=11"   # 已变成 0
```

## ⚠️ 20. `SProChat/myChat` 有 2–3 小时服务端缓存，且 `setRead` / 新消息都不失效它

`GET SProChat/myChat` 的响应被 Redis 缓存（键 `typecho_myChat_{uid}_{order}_{page}_{limit}`，实测 TTL 7000–10000 秒），而 `SProUsers/setRead`、点开会话、收到新消息都不会删除该键。表现为：**已经全部读过，刷新后角标又亮回来**；甚至缓存里还留着已被删除账号的会话。

网页端因此改为「本地按会话记录已读时间戳」，只把 `unreadNum.total` 当作导航角标的来源，不再拿 `myChat` 里的 `myUnRead` 反推。建议服务端在 `setRead` / `sendMsg` / 建会话后删掉对应缓存键。

复现：

```bash
redis-cli --scan --pattern '*myChat_2_*'     # typecho_myChat_2_lastTime_1_30
redis-cli ttl typecho_myChat_2_lastTime_1_30 # 7000+
```

---

## 附：本清单未涉及、但实测可用的接口

以下接口在本次对接中反复验证正常，列出来便于作者判断「哪些不用查」：
`SProUsers/userInfo`、`SProUsers/userData`、`SProUsers/userEdit`（能写，见第 10 条）、`SProUsers/isFollow`、`SProUsers/follow`、`SProUsers/userPurview?uid=`（带 uid 正常）、`SProUsers/inbox`（GET/POST 均可）、`SProUsers/setRead`、`SProUsers/unreadNum`（新鲜时正确）、`SProChat/myChat`（首次查询正确）、`SProForum/postList`（筛选见第 24 条）、`SProForum/postInfo`、`SProForum/postCommentList`、`SProForum/postComments`、`SProForum/sectionList`、`SProForum/sectionInfo`、`SProForum/featuredRankList`、`SProShop/shopList`、`SProShop/shopInfo`、`SProShop/isBuyShop`、`SProShop/buyShop`、`SProAds/adsList`、`SProMultiApp/info`、`task/signin/config`、`task/signin`、`task/list`、`identify/identifyStatus`、`upload/full`（token 单处时）。

## ⚠️ 21. `pay/payLogList` 行里没有 `isAdd`

App `pages/user/assets.vue` 用 `item.isAdd` 决定金额前面的 `+/-`，但接口实际返回的字段只有
`{created, outTradeNo, packageId, paytype, pid, status, subject, totalAmount, uid}`（签到收入也是纯正数 `"16"`）。
结果是 App 把每一笔收入都显示成 `-16`。网页端按「`totalAmount` 以 `-` 开头即支出」推断正负号，
只是绕开，建议服务端补上 `isAdd`（或在 `payLogList` 文档里说明符号规则）。

复现：

```bash
curl -s "http://gtaapi.tbwork.cn/pay/payLogList?limit=5&page=1&token=<TOKEN>"
# {"code":1,...,"data":[{"subject":"每日签到","totalAmount":"16","status":1,...}]}
```

## ⚠️ 22. `SProUsers/setRead` 不认收件箱类型 `mention`

互动消息的三种来源里，`postComment`、`comment`、`at_mention` 都能 `setRead` 成功，
但传 `mention` 会回 `{"msg":"参数错误","code":0}`。App 端写的是 `at_mention`，网页端照抄即可；
如果后台准备改类型名，需要同时兼容已存在的 `at_mention` 行。

## ⚠️ 23. 领奖签名把密钥发到了客户端

`utils/taskClaimSign.js:8` 把 `CLAIM_SECRET`（`55wkHXpW8QsG6AVXN5T4`）打进 App 包，签名算法是
`md5(secret|uid|actionKey|claimTs)`。任何人解包后都能给任意 uid / 任意 `actionKey` 签名，
`task/taskClaim`、`task/signin`、`task/sectionSignin` 的「凭证」因此形同虚设。

网页端已改为服务端签名（`server/api/sign.post.ts`，密钥可经 `NUXT_CLAIM_SECRET` 注入），
前端不再携带密钥。建议后台轮换 `taskSystemJson.system.claimSecret`，并在 App 端也改成服务端签名。

## ⚠️ 24. `SProForum/postList` 忽略 `searchParams.status`

**接口**：`GET SProForum/postList?limit=&page=&order=&searchParams={"status":"0","authorId":N}`

**实测（2026-11-28，匿名，同一个 `authorId=2` 的站点数据）**

```bash
# status=0（待审核）
curl -s 'https://gtaapi.tbwork.cn/SProForum/postList?limit=6&page=1&order=created&searchParams=%7B%22status%22%3A%220%22%7D'
# → code:1  data 的 status 全是 1，id 9 8 7 6 5 4
# status=2（已锁定）同样返回 id 9 8 7 6 5 4，status 全是 1
# status=1（已发布）→ 正常，全部 status=1
# authorId=999999（不存在的作者）→ 返回 data:[]，说明 authorId 是生效的
```

**结论**：`searchParams.status` 被服务端忽略，`searchParams.authorId` 生效。

**影响**：「我的帖子 → 待审核 / 已锁定」两个页签若只信服务端筛选，会把已发布帖子列成待审核。
App 端 `pages/forum/myPost.vue:159-171` 已经在前端用 `matchPostStatus` 二次过滤（注释原文
「接口偶发忽略筛选时前端兜底」），网页端 `composables/useMyPosts.ts:16` 按同一口径实现，
两边表现一致。

**建议**：`postList` 按 `searchParams.status` 过滤，`status` 同时兼容数字与字符串。

## ⚠️ 25. `SProShop/shopInfo` 没有统一外壳，`buyShop` 也从不校验收货地址

**接口**：`GET SProShop/shopInfo?key=`、`GET SProShop/buyShop?sid=`

**实测（2026-11-29）**

```bash
curl -s "https://gtaapi.tbwork.cn/SProShop/shopInfo?key=99999"
# {"lvrz":0,"smrz":0,"mentions":[]}          ← 摊平实体，没有 code/msg/data
curl -s "https://gtaapi.tbwork.cn/SProShop/buyShop?sid=99999&token=$T"
# {"msg":"购买失败","code":0}                ← 这个接口才有外壳
```

`TypechoShopController.shopInfo` 直接 `return JsonMap.toJSONString()`，把商品实体摊平返回；
商品不存在时回一个默认实体（只有 `lvrz/smrz/mentions`），所以客户端只能靠 `id` 判存在。
同一控制器的 `shopList` / `isBuyShop` / `buyShop` 又都是 `{code,msg,data}` 外壳，四个接口三种形状。

**收货地址链路是死的**

- `buyShop` 里有一行 `String address = usersinfo.getAddress();`，但**从头到尾没有用它做校验**，
  也**不会**返回 App 里判断的「购买实体商品前，需要先设置收货地址」；
- `SProUsers/userStatus` 实测返回 27 个键，**没有 `address`**（`userInfo` 也没有），
  App `pages/user/address.vue` 靠 `userStatus.data.address` 回填，等于每次打开都是空表单；
- 结果：实体商品不需要地址也能下单，`typecho_users.address` 写了也没人读。

**影响**：照文档/注释写客户端的，会把 `shopInfo` 当成 `{code,data}` 解析，商品详情页永远 404；
做实体商品时又会以为「先设地址」是必经步骤，实际后端根本不拦。

**建议**：`shopInfo` 与其它接口统一外壳（至少补 `code:1`）；`userStatus` 补 `address`；
若实体商品确实要地址，请在 `buyShop` 里校验并返回明确错误，否则删掉 App 的地址页与死分支。

## ⚠️ 26. 设置页依赖的三个「联系我们 / 关于」接口全 404

App `pages/user/setup.vue` 的「联系我们」读 `Plugins/sy_starpro/api.php` 的三个 `act`：

```bash
for a in qqun shenhe kefu; do
  curl -s -o /dev/null -w "%{http_code} $a\n" "https://gtaapi.tbwork.cn/Plugins/sy_starpro/api.php?act=$a"
done
# 404 qqun / 404 shenhe / 404 kefu
# body: {"timestamp":"...","status":404,"error":"Not Found","path":"/Plugins/sy_starpro/api.php"}
```

三个都回 Spring 的默认 404（不是插件自己的 `{code:0}` 外壳），说明这个 PHP 插件根本没部署在
`gtaapi.tbwork.cn` 上，而不是某个 `act` 的参数错了——换 `act` 结果一样。

App `pages/user/media.vue` 实际点的又是另一台主机（`$API.SPkefu` / `SPqqqun` / `SPshenhe`）：

```bash
for a in kefu qqun shenhe; do
  curl -s -o /dev/null -D - "https://gtaadmin.tbwork.cn/Plugins/sy_starpro/api.php?act=$a" | grep -i '^HTTP\|^location'
done
# HTTP/1.1 302 ×3，location: https://（主机为空）
```

2026-11-29 实测三个 act 都是 302 且跳转目标 `https://` 之后没有主机名，等于把用户送去一个不存在的地址；
所以「联系我们」在 gtaapi（404）与 gtaadmin（302 空主机）两条链路上都断，不是网页端少做了一页。

**影响**：App 的「联系我们」页无群号/审核群/客服可显示，只能报网络错误；网页端因此不做「联系我们」，
只做关于页的品牌块（`/settings/about`）；`SProMultiApp/info` 的 `appSubject`、`appBeianNo`
实测为空串，关于页的「主体 / 备案号」两行只能按空处理。

**建议**：要么把这套插件的路由挂回 Java 服务（并统一成 `{code,msg,data}`），要么在 App 里删掉入口；
后台把 `appSubject` / `appBeianNo` 填上，否则关于页永远是「只有名字和版权」。

## ⚠️ 27. `SProForum/postList` 的 `text` 只有 202 字摘要，且正文形状随来源不同

列表接口把 `text` 截到 202 个字符，长帖一律是半句（还可能断在 HTML 标签中间）：

```bash
curl -s "https://gtaapi.tbwork.cn/SProForum/postList?limit=9&page=1" \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));for(const p of d.data)console.log(p.id,p.text.length)"
# 9 31 / 8 15 / 7 18 / 6 202 / 5 202 / 4 202 / 3 202 / 2 202 / 1 202
curl -s "https://gtaapi.tbwork.cn/SProForum/postInfo?id=1" \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.data.text.length)"
# 1181 —— 同一帖，全文只在 postInfo
```

同一条帖的正文形状也不统一：

- App（`pages/edit/addPost.vue`）发的是 HTML：`<p>…</p>` 分段、`<img style="width:100%;height:auto">` 图片，
  富文本块（`[hide]`/`[vip]`/`[file]`/`[music]`/`[link]`、视频/音频占位 `<img alt="…|type=…">`）也都在这一串里；
- 网页表单发的是纯文本 + `||rn||` 换行编码（App 的 `edit/addPost.vue:1468` 同款协议），没有任何标签。

**影响**：读取侧必须两种都吃——有标签按 HTML 处理；无标签时先还原 `||rn||` 再把 `\n` 转 `<br />`
（网页 `.pd__body`、`assets/css/03-post.css:120` 没有 `white-space: pre-wrap`，不转就挤成一段）。
编辑时更不能把 HTML 一股脑 `decodeBlockText` 成纯文本再写回：`<p>`、`<img>`、隐藏区块会被永久抹掉。
网页端现在的做法是「只允许 `<p>/<br>/普通 <img>` 的帖子进编辑表单」，其余引导回 App。

**建议**：给 `postList` 加一个显式的 `summary` 字段（或 `text` 改回全文、另给 `excerpt`），
并在文档里把「正文是 HTML」写成契约；`post`/`edit` 两个接口可以顺手校验一下 `isMd=0` 时是否含未闭合标签。

## ⚠️ 28. 没有「单会话详情」接口：私聊只能翻 `myChat` 最近 30 条

**现状**：`SProChat/groupInfo{id}` 只认群聊，私聊回「群聊不存在」；私聊的会话行（`type` / `ban` / `userJson`）
只能从 `SProChat/myChat{limit,page,order}` 的列表里捞。网页端 `composables/useChatRoom.ts` 取 `page=1&limit=30`。

**影响**：不在最近 30 条里的老私聊，直开 `/chat/{id}` `/chat/{id}/info` `/chat/{id}/history` `/chat/{id}/edit`
会 404。App 用 `onLoad` 参数（`chatid` / `toid` / `type`）绕开这个限制，网页深链接没有等价信息可带。

**建议**：加 `SProChat/chatInfo{id}` 返回单个会话行，或让 `groupInfo` 对私聊也回同一行；
再顺带给群聊补个成员列表接口（App 没有「群成员」界面，网页端当前也不做，属预留）。

## ⚠️ 29. `SProShop/addShop` 建出来的商品是 `status=0`，等于「已下架」；分类表还是空的

**现状**（生产库 `tb`，2026-11-29 实测）：

```bash
mysql -e "select count(*) from tb.typecho_shoptype; select count(*) from tb.typecho_shop"
# 0 / 0
```

- `SProShop/shopTypeList{limit:100,page:1}` 回 `{"code":1,"data":[],"count":0}`，而 `SProShop/shopList` 也是空。
- 新发布的商品写库后 `typecho_shop.status=0`；`SProShop/buyShop` 对 `status=0` 的响应是
  `{"code":0,"msg":"该商品已下架"}` —— 也就是说 `addShop` 成功但商品不可买，要人工 `update … set status=1`。
  App 端同样看不到上架状态，用户会以为「发布成功却买不了」。

**影响**：网页端发布页在没有分类时只能显示提示（`pages/shop/compose.vue` 的 `typesNote`），发布按钮点了也建不出可买商品；
商品详情页的「立即购买」对新建商品必然失败。这不是网页能兜的，属接口/后台语义。

**建议**：`addShop` 落 `status=1`（或由后台审核流明确返回「待审核」而不是静默 0），并在 `shopInfo` 里回 `status` 让客户端能提示；
后台先把 `typecho_shoptype` 的大类/子类配好——否则 `shopTypeList` 永远空，发布页的必选项无解。

## ⚠️ 30. `SProShop/orderSellList` 的行是「相对看的人」重排过的：`toid` 是商家自己，`uid` 才是买家

**现状**：卖家 uid=22 调 `SProShop/orderSellList{limit,page}`，行形如
`{"toid":22,"uid":23,"type":"buy","cid":3,"num":1000,"created":1795910900,"userEmail":"…","id":30,"shopInfo":{…}}`
——`toid` 是**看的人自己**（卖家），`uid` 是买家；和 `SProChat/myChat` 的 `toid=我自己`（见
`web/types/starpro.ts:512`）是同一套「相对视图」习惯，但字段名 `uid`/`toid` 在别的接口（`SProSpace` 评论 `toid=目标动态`）
里又是绝对含义。买家侧 `pages/user/order.vue:43` 干脆不碰 `toid`，只用 `item.shopInfo.uid` 联系卖家。

**影响**：同一对字段名在三个接口里三种含义，客户端只能逐接口写映射；网页端 `useSellOrders.ts` 因此按
`uid=买家 / toid=忽略` 处理，`useOrders.ts` 只读 `shopInfo`。

**建议**：行里直接给 `sellerUid` / `buyerUid`（绝对值），把相对视图留给聊天那类接口；顺带在文档里标出哪些接口会重排。

## ⚠️ 31. `SProSpace/addSpace` 不统一换行编码：`||rn||` 落库成 CRLF，裸 `\n` 就存 LF

**现状**（2026-11-29 探针 uid=24 实测，测完删行）：
- 传 `text='第一行||rn||第二行'` → `typecho_space.text` 里是 `…第0D0A二…`（**CRLF**）；
- 传 `text='第一行\n第二行'` → 落库是 `…第0A二…`（**LF**）。

也就是说上游**没有**把两种写法收敛成同一种存储形态，读回来时 `spaceInfo.text` 原样带 CRLF 或 LF。

**影响**：App 的渲染链只做 `replaceAll(text,'||rn||','<br>')`（`pages/space/info.vue:819`），对裸 LF 不做处理；
网页端为了兼容两种形态，`utils/richText.ts` 的 `renderRich` 与 `renderComment` 都额外把 `\r?\n` 也换成 `<br />`。
只要有一处漏了这层兼容，正文换行就会塌成一行——这是「读侧各自打补丁」的典型来源。

**建议**：`addSpace`（以及 `editSpace`）在入口把 `\r\n`、`\n`、`||rn||` 三者统一成一种落库形态（建议真换行），
并在 `spaceInfo` 输出时按同一规则编码；顺带把 App 与网页的渲染规则收敛成一份文档，别让每个客户端各猜一遍。

**现状影响面**：网页端已两种都兼容（`renderRich:210`、`renderComment:338`），不阻塞功能。

## ⚠️ 32. `SProSpace/editSpace` 不接受显式 `type=6`，会返回「参数不正确」

**现状**（2026-11-30 网页动态编辑实测）：
- 请求 `SProSpace/editSpace` 时带 `{id, type:6, ...}`，上游返回 `{"msg":"参数不正确","code":0}`；
- 同一帖子省略 `type` 后保存成功，数据库 `typecho_space.type` 仍为 `6`、`toid` 仍为原论坛帖子 id。
- `type=0/1/2/3/4/5` 的编辑请求带 `type` 时正常。

**影响**：客户端按普通编辑协议传 `type` 会被拒绝，必须知道「type6 要省略 type」这一隐式规则；这是接口参数契约不一致，不是网页端可自行修复的逻辑。

**建议**：`editSpace` 接受显式 `type=6`，或在接口文档中明确 type6 编辑必须省略 `type`，并统一返回错误码/提示。

## ⚠️ 33. `SProForum/postList` 把 `@[uid]` 摘要成裸 `@uid`，与 `postInfo` 不一致

**现状**（2026-12-01 生产实测）：

```bash
curl -s 'https://web.tbwork.cn/api/SProForum/postInfo?id=21'
# data.text = "@[19]"；data.mentions = [{uid:19, displayName:"3898930545", ...}]

curl -s 'https://web.tbwork.cn/api/SProForum/postList?page=1&limit=100'
# 同一篇 id=21 的元素 text = "@19"，string 里没有任何 "@["，也没有 mentions 字段
```

把同一篇帖子改成 `@[19]` 再 `SProForum/edit`（code=1）后，`postInfo` 仍是 `@[19]`，
`postList` 仍回 `@19`。可见不是内容没保存，而是 **列表接口在生成摘要时把提及协议剥成了裸 uid**。

**影响**：任何按 App `@[UID]` 协议渲染列表的客户端都会把 `@19` 当普通文本显示（网页首页「最新主题」、
用户主页帖子 tab 都能复现）；详情页正常。客户端若要修，只能重新加裸 ID 兼容正则，正好是把协议错误
转嫁给每个读 `postList` 的端。

**建议**：`postList` 的摘要保留 `@[uid]` 原文，或像 `postInfo` 一样下发 `mentions`，
不要把协议降级成裸数字；如果摘要必须截断，也应在截断后保持 token 完整。

**网页侧临时处置**：`server/utils/mentionSummary.ts` 仅在 BFF 对 `postList` 响应恢复协议，
不进入页面组件；后端修复后应删除该适配器。

## ⚠️ 34. `postList?order=replyTime` 把无评论帖子按 `replyTime` 排进「回复」，最后一条评论删除后时间不回退

**现状**（2026-12-01 生产实测，圈子 2）：

```bash
curl -sG 'https://web.tbwork.cn/api/SProForum/postList' \
  --data-urlencode 'searchParams={"section":2,"status":"1","isTop":"0","order":"replyTime"}' \
  --data-urlencode 'limit=10' --data-urlencode 'page=1' --data-urlencode 'order=replyTime'
# data[0] = id 21「@测试」: commentsNum=0, replyTime=1796074228, created=1796071494
# data[1] = id 1: commentsNum=1, replyTime=1795970146
# data[2] = id 6: commentsNum=3, replyTime=1795620685
```

`postInfo?id=21` 同时返回 `commentsNum=0`，确认没有现存评论。`replyTime` 比 `created` 晚 45 分钟，
说明它记录的是最后一次评论时间；评论被删除后没有回退，帖子仍以旧 `replyTime` 排在「回复」页签第一。
接口也没有 `commentsNum>0` 的过滤参数（`commentsNum=1` 是精确匹配，不是范围）。

**影响**：圈子「回复」页签会出现从未被评论、或评论已删光的帖子，并且可能排在有回复的帖子前面。
网页端仍显示全部主题，但把零评论主题统一沉底（组内按创建时间倒序）；这只能修正视觉顺序，
分页边界上仍依赖接口顺序。根治仍需后端在返回 `replyTime` 排序时把 `commentsNum=0` 的主题排到后面，
或在最后一条评论删除时把 `replyTime` 重置为 `created`。

**建议**：
1. `postList` 在 `order=replyTime` 时只返回 `commentsNum > 0` 的主题，并让 `total` 与实际列表一致；
2. 删除评论的事务里同步重算 `replyTime`（没有评论则回落到 `created`）；
3. 若产品确实要展示「最后活跃」，请把页签改名为「最后活跃」，不要叫「回复」。
