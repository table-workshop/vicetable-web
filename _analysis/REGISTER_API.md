# 注册接口核对（网页端）

核对时间：2026-12-05  
范围：`StarProApi.jar` 中的 `TypechoUsersController`、`RegSendCode`、`regConfig`、`getKaptcha`；App `pages/user/register.vue`；网页端 BFF。

> 原则：以下 API 行为只做记录。发现真实 API 缺陷时，网页端不修改上游、不伪造成功、不绕过校验。
>
> 当前邮箱验证、图形验证码、邀请码均未开启，这是运营配置，不是接口缺陷。

## 一、当前运营配置

生产 `GET /api/SProUsers/regConfig` 返回：

```json
{"msg":"","code":1,"data":{"isPhone":0,"isEmail":0,"isInvite":0}}
```

含义：

| 字段 | 当前值 | 运营状态 |
| --- | --- | --- |
| `isEmail` | `0` | 邮箱验证码未开启 |
| `isInvite` | `0` | 邀请码未开启 |
| `isPhone` | `0` | 手机号注册未开启 |

因此当前注册是**直接注册**：

- 不发送邮箱验证码；
- 不要求邀请码；
- 不要求图形验证码；
- 提交账号、邮箱、密码即可创建账号。

`SProUsers/RegSendCode` 在 `isEmail=0` 时返回「邮箱验证已经关闭」，这是接口按运营配置拒绝发送，不是发送失败或 API bug。

`SProUsers/getKaptcha` 仍存在，但当前运营没有开启图形验证码，网页端不会主动要求用户填写。

## 二、当前可用接口

| 接口 | 方法 | 参数 | 说明 |
| --- | --- | --- | --- |
| `SProUsers/regConfig` | GET | 无 | 返回 `isEmail`、`isInvite`、`isPhone`；允许游客。 |
| `SProUsers/userRegister` | POST | `params=JSON.stringify({name,mail,password,code?,inviteCode?})` | 允许游客；成功时 `code=1, msg=注册成功`。 |
| `SProUsers/RegSendCode` | GET | `params=JSON.stringify({mail})`，可选 `verifyCode` | 允许游客；仅在邮箱验证开启时使用。 |
| `SProUsers/getKaptcha` | GET | 无 | 返回 JPEG；仅在图形验证码开启时使用。 |
| `SProUsers/userLogin` | POST | `params=JSON.stringify({name,password})` | 注册成功后建立登录态。 |

当前 `regConfig` 返回的是注册开关；`SProMultiApp/info` 返回的是多应用 V2 的站点/应用配置，两者职责不同。

## 三、App 的遗留调用（客户端问题，不是 API 问题）

App `StarAPP源码/ViceTable/pages/user/register.vue:800` 的 `regConfig()` 仍在调用：

```js
url: that.$API.getLegacyAppinfo(),   // systemStarPro/app
data: { key: that.$API.getAppKey() } // 旧版 appKey，实际为空
```

`utils/api.js:17-18` 中：

```js
var appKey = "";                 // 旧版应用 key
var multiAppKey = "NrhhpE5P";    // 多应用 V2 key
```

后台旧应用列表已经废弃，ViceTable 实际登记在多应用 V2：

```text
GET /SProMultiApp/info?key=NrhhpE5P
{"code":1,"data":{"name":"ViceTable","appKey":"NrhhpE5P","appSource":"v2",...}}
```

所以 App 实际请求是 `systemStarPro/app?key=`，返回「应用不存在或密钥错误」是旧接口的正常结果。这里的问题是 **App 注册页仍调用旧版接口**，不是 API 缺应用，也不应修改 API 或伪造 key 去适配。

App 注册功能现在仍然可用，是因为 `isEmail / isInvite / verifyLevel` 默认值都是 `0`，恰好与当前运营配置一致。默认值覆盖了接口失败，所以表面正常；一旦开启邮箱验证、邀请码或图形验证码，App 仍会按 `0` 处理，问题才会暴露。

正确方向：

- 通用应用配置：`SProMultiApp/info` + `getMultiAppKey()`；
- 注册开关：`SProUsers/regConfig`；
- 不再调用 `systemStarPro/app`。

## 四、注册字段与校验

`SProUsers/userRegister` 的 `params` 字段：

```json
{
  "name": "账号",
  "mail": "邮箱",
  "password": "密码",
  "code": "邮箱验证码，可选",
  "inviteCode": "邀请码，可选"
}
```

当前运营配置下，`code` 和 `inviteCode` 都不需要提交。

App 的本地规则：

- 账号：只允许数字和英文字母；
- 密码：至少包含字母和数字，长度大于 5 位；
- 邮箱：当前页面要求填写，但服务端在 `isEmail=0` 时不校验邮箱验证码。

网页端沿用同一套字段和校验，不自行增加运营未开启的验证步骤。

## 五、网页端实现

- `server/api/auth/register/config.get.ts`：读取 `SProUsers/regConfig`，失败不猜默认值。
- `server/api/auth/register/send-code.post.ts`：按 App 的 GET 方式转发 `RegSendCode`，保留上游错误。
- `server/api/auth/register.post.ts`：提交 `userRegister`；仅当 `code=1 && msg=注册成功` 后自动调用 `userLogin`，再 `fetchMe` 写 httpOnly `vt_sess`。
- `pages/register.vue`：账号、邮箱、密码、确认密码、协议；按配置显示邮箱验证码和注册码；错误原样展示。
- `pages/login.vue`：提供“注册一个”入口。

网页端不会调用 `systemStarPro/app`，也不会把 `SProMultiApp/info` 当作注册开关。

## 六、本地验证

- `npm run typecheck` 通过。
- `npm run build` 通过，产物 `Σ 4.66 MB (1.06 MB gzip)`。
- `/register` 返回 200；1440 / 390 / 320 三个视口无横向溢出；移动端把三步说明收起，让表单进入首屏。
- `/api/auth/register/config` 返回生产真实配置 `{"isEmail":0,"isInvite":0,"isPhone":0}`。
- 空表单、非法账号、弱密码、密码不一致、未勾选协议均返回明确错误。
- `send-code` 在 `isEmail=0` 时返回「邮箱验证已经关闭」，没有伪造发送成功。
- 没有创建生产测试账号，避免污染真实用户数据；真实注册写库路径尚未用可删除的测试号执行。

## 七、结论

- 当前邮箱验证、图形验证码、邀请码未开启，属于运营配置；网页端按 `isEmail=0`、`isInvite=0` 走直接注册，这是正确行为。
- 没有修改 `StarProApi.jar`，没有绕过任何验证码、邀请码或邮箱校验。
- `systemStarPro/app` 的“应用不存在”是 App 客户端仍在调用旧版接口，不是 API 缺陷。
- `SProUsers/regConfig`、`SProUsers/userRegister`、`SProUsers/RegSendCode` 已完成接口核对；`SProUsers/getKaptcha` 当前未启用，未做实际图形验证码流程验证。是否启用对应功能由运营开关决定。
