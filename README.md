# ViceTable Web

ViceTable 的网页端：一个面向 GTA6 玩家社区的 Nuxt 3 应用，覆盖首页、圈子、帖子、动态、榜单、商城、消息、用户主页、登录注册和个人中心。

**仓库地址：** <https://github.com/table-workshop/vicetable-web>

**预览网站：** <https://web.tbwork.cn>

**授权：** 源码可见，允许二开和商业化运营；禁止分发、转售。详见 [LICENSE](LICENSE)。

仓库只包含**网页前端 + 同源 BFF**。后端的 StarPro API、管理后台、数据库、邮件服务、对象存储和 App 客户端都不在这个仓库里，也不随本项目分发。

> **授权边界**
>
> 本项目使用的后端/API 是授权制产品。部署前需要先从 API 提供方取得：
>
> - API 域名及其 `Host` 域名授权
> - 多应用 V2 的 `appKey`
> - 与后台 `taskSystem.claimSecret` 一致的签到/领奖密钥
> - 服务器出口 IP 白名单（如果提供方启用了 IP 限制）
>
> 不要把买来的后端、数据库、后台源码或真实密钥放进这个仓库，也不要绕过 API 的域名/应用授权。

## 获取代码

```bash
git clone https://github.com/table-workshop/vicetable-web.git /www/wwwroot/vicetable-web
cd /www/wwwroot/vicetable-web
```

仓库是公开的，安装教程在 [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)，也可以直接在 GitHub 上查看：

<https://github.com/table-workshop/vicetable-web/blob/main/docs/DEPLOYMENT.md>

## 前置依赖（官方文档）

部署网页端前，请先按官方文档完成 StarAPI、Star 后台和 App：

| 依赖 | 官方文档 |
| --- | --- |
| StarAPI | [官方文档](https://www.yuque.com/senyun-ev0j3/starpro/sm9c2gn2l3u7zmqb) |
| Star 后台 | [官方文档](https://www.yuque.com/senyun-ev0j3/starpro/csfb0v0fm0l5sn0t) |
| Star App | [官方文档](https://www.yuque.com/senyun-ev0j3/starpro/sui020bolahkvtw4) |

本仓库只包含网页端，不提供 StarAPI、后台或 App 的安装步骤。后端源码和授权不在本仓库中分发。

---

## 目录

- [获取代码](#获取代码)
- [前置依赖（官方文档）](#前置依赖官方文档)
- [技术栈](#技术栈)
- [架构](#架构)
- [功能范围](#功能范围)
- [本地开发](#本地开发)
- [环境变量](#环境变量)
- [构建与生产部署](#构建与生产部署)
  - [一键安装脚本（CentOS）](#一键安装脚本centos)
  - [手动构建流程](#手动构建流程)
- [登录、注册与业务开关](#登录注册与业务开关)
- [安全说明](#安全说明)
- [常见问题](#常见问题)
- [目录结构](#目录结构)
- [文档](#文档)
- [授权与再分发](#授权与再分发)

## 技术栈

| 层 | 技术 |
| --- | --- |
| 框架 | Nuxt 3.17 / Vue 3.5 |
| 渲染 | SSR（Nitro） |
| 服务端 | Nitro BFF 路由 |
| 样式 | 原生 CSS + 设计 token，无 UI 框架 |
| 包管理 | pnpm 9.15 |
| Node | `>=20.6`；生产镜像使用 Node 22 |
| 容器 | Docker / Docker Compose |
| 字体 | 自托管 Inter + 中文系统字体回退 |

没有独立数据库。页面需要的用户、帖子、圈子、商城、消息等数据全部来自上游 API；网页端只保存 httpOnly cookie 中的登录凭据和签名资料快照。

## 架构

```text
浏览器
  │  HTTPS
  ▼
Nginx / Caddy
  │  http://127.0.0.1:3000
  ▼
Nuxt SSR + Nitro BFF
  ├─ /api/**           同源反代，服务端补 token
  ├─ /api/auth/**      登录、注册、会话、退出
  ├─ /api/upload       multipart 上传代理（10MB）
  └─ SSR 页面
        │  HTTPS + Host: <授权的 API 域名>
        ▼
  授权 API（StarPro）
```

关键点：

1. **浏览器拿不到上游 token。** 登录成功后，token 写入 httpOnly `vt_token`；页面只读取服务端签名的 `vt_sess` 快照。
2. **所有上游请求都经过 BFF。** `/api/**` 会补 token、限制方法和请求体大小、禁止缓存个性化数据。
3. **Host 是 API 授权的一部分。** 服务端请求上游时会发送 `Host: NUXT_API_HOST`；该域名必须是 API 提供方登记给你们的域名。
4. **网页不直接连数据库。** 数据一致性、业务规则、验证码、邮件、邀请码都由上游决定。

## 功能范围

- 首页聚合、公告、最新主题
- 圈子列表、圈子详情、圈子成员/版主
- 帖子列表、帖子详情、发帖/编辑、草稿
- 动态、关注动态、用户主页、空间
- 榜单：作品榜、用户榜
- 商城：商品列表、商品详情、下单、我的店铺/订单
- 消息：私信面板、消息中心、群聊助手、系统通知
- 用户：登录、注册、找回/记住登录、签到、任务、邀请、钱包
- 设置：个人资料、安全、隐私、通知、输入习惯、协议/隐私政策
- 浅色/深色双主题；默认浅色
- 桌面、平板、390/320 移动端响应式

## 本地开发

### 1. 准备

- Node.js `>=20.6`，推荐 Node 22 LTS
- pnpm `9.15.0`
- 一个可访问的授权 API，以及对应的 `appKey`

```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
```

### 2. 安装依赖

```bash
pnpm install --frozen-lockfile
```

### 3. 配置环境变量

```bash
cp .env.example .env
```

生成会话密钥：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

把结果填入 `NUXT_SESSION_SECRET`。`NUXT_CLAIM_SECRET` 必须向 API 提供方索取，不能用随机值替代线上值。

### 4. 启动开发服务器

```bash
pnpm dev
```

默认地址：`http://localhost:3000`。

### 5. 本地检查

```bash
pnpm typecheck
pnpm build
```

`pnpm build` 会生成 `.output/`，后续 Docker 部署直接使用这个产物。

## 环境变量

完整模板见 [.env.example](.env.example)。

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `NUXT_SESSION_SECRET` | 是 | `vt_sess` / `vt_rm` 的 HMAC 密钥，至少 32 个随机字符。更换后所有浏览器需要重新拉一次资料。 |
| `NUXT_CLAIM_SECRET` | 是（使用签到/任务时） | 必须与 API 后台 `taskSystem.claimSecret` 完全一致，用于签到和任务领奖签名。 |
| `NUXT_API_HOST` | 是 | API 授权域名，例如 `gtaapi.tbwork.cn`。请求上游时作为 `Host` 头发送。 |
| `NUXT_API_ORIGIN` | 否 | API 的 HTTPS origin，例如 `https://gtaapi.tbwork.cn`。默认由 `NUXT_API_HOST` 推导；只有非 443/内部网关时才需要单独设置。 |
| `NUXT_PUBLIC_MULTI_APP_KEY` | 是 | 多应用 V2 的公开 `appKey`。当前默认值是 ViceTable 的 `NrhhpE5P`；其他部署必须换成自己的授权应用 key。 |
| `WEB_PORT` | 否 | 容器映射到宿主机的端口，默认 `3000`，只绑定 `127.0.0.1`。 |
| `TZ` | 否 | 服务端时区，默认 `Asia/Shanghai`。 |

### 变量之间的关系

```dotenv
NUXT_API_HOST=api.example.com
NUXT_API_ORIGIN=https://api.example.com
NUXT_PUBLIC_MULTI_APP_KEY=your-authorized-app-key
```

- `NUXT_API_HOST` 和 `NUXT_API_ORIGIN` 的域名应当一致。
- `NUXT_API_ORIGIN` 只能写 origin，不要带 `/api` 或结尾路径。
- 如果 API 提供方只登记了 `api.example.com`，请求却发 `Host: www.example.com`，上游会按未授权域名拒绝。
- 不要把 `NUXT_CLAIM_SECRET` 写进前端代码、公开仓库或浏览器可见的变量。

## 构建与生产部署

### 一键安装脚本（CentOS）

仓库根目录提供 `install.sh`，适合全新的 CentOS 7/8/9 服务器。用 root 在项目目录执行：

```bash
sudo bash install.sh
```

如果脚本不在项目目录中运行，默认安装到 `/www/wwwroot/vicetable-web`。

如果服务器没有 Git，先把脚本本身下载到服务器，再执行：

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh && sudo bash /tmp/install.sh
```

脚本会下载 GitHub 源码压缩包并解压到安装目录。`--update` 自动拉取更新仍然需要 Git。

脚本只负责这些事：

- 检查 CentOS 版本、架构、内存、磁盘和端口
- 检测 Docker / Docker Compose；缺失时让你选择脚本安装或自行安装
- 提供 Docker CE 软件源、Docker 镜像加速和 npm 源的选择
- 交互填写 API Host、API Origin、appKey、claimSecret、网页端口
- 自动生成 `NUXT_SESSION_SECRET`，写入权限为 `600` 的 `.env`
- 用 `node:22-bookworm` 容器构建 `.output`
- 执行 `docker compose up -d --build`，并检查 `127.0.0.1:端口`

脚本**不安装 Nginx**，只读取检测 Nginx 是否安装、是否运行、80/443 是否监听以及配置路径；也不会创建宝塔站点、绑定域名、配置反向代理或申请 SSL。Nginx、站点、域名和证书都需要你在宝塔面板自行完成。

如果服务器还没装 Nginx，脚本仍会把容器部署到 `127.0.0.1:3000`，但公网访问要等你装好 Nginx 并配置反向代理。

更新代码后重新部署：

```bash
cd /www/wwwroot/vicetable-web
sudo bash install.sh --update
```

安装日志默认写入 `/var/log/vicetable-web-install.log`。完整的服务器准备、Docker 部署和面板配置说明见 [安装与部署教程](docs/DEPLOYMENT.md)。

### 手动构建流程

手动流程（构建机已经安装 Node 22）：

```bash
# 1. 安装依赖
pnpm install --frozen-lockfile

# 2. 配置生产 .env
cp .env.example .env
# 编辑 .env，填入真实密钥和授权 API 信息

# 3. 类型检查和构建
pnpm typecheck
pnpm build

# 4. 构建并启动容器
docker compose up -d --build

# 5. 查看状态
docker compose ps
docker compose logs -f web
curl -I http://127.0.0.1:3000/
```

> **CentOS 7 注意**
>
> CentOS 7 的 glibc 版本较低，不能直接在宿主机运行 Node 22。生产部署使用 Docker 构建容器生成 `.output`，具体命令见 [安装教程第 5 节](docs/DEPLOYMENT.md#5-用-docker-构建-output)。不要在 CentOS 7 上为了省事降低 Node 版本。

`Dockerfile` 是运行镜像：它复制已经生成的 `.output/`，不在镜像里执行构建。因此无论用构建机上的 `pnpm build`，还是用第 5 节的 Node 22 容器构建，**都必须先得到 `.output/`**。`.dockerignore` 已保留 `.output`，同时排除了 `.env`、`node_modules` 和 `.nuxt`。

生产环境前面需要 Nginx/Caddy 终止 TLS，并把 `X-Forwarded-Proto` 传给容器，否则 httpOnly cookie 的 `Secure` 判定会不正确。

完整的服务器准备、Docker 部署、面板反向代理与升级回滚说明见：

- [安装与部署教程](docs/DEPLOYMENT.md)

## 登录、注册与业务开关

### 登录

- 登录请求由 BFF 发往 `SProUsers/userLogin`。
- 成功后服务端写入 httpOnly `vt_token`，再用 token 拉取 `SProUsers/userStatus`，签名成 `vt_sess`。
- 勾选“记住这台设备”时，额外保存 `vt_rt` 和签名后的快捷登录卡片信息。
- 浏览器端不直接保存上游 token。

### 注册

- 网页端使用 `SProUsers/regConfig` 读取 `isEmail` / `isInvite` / `isPhone`。
- 邮箱验证码、邀请码、图形验证码是否出现，由上游配置决定。
- 注册成功后自动调用登录接口；自动登录失败时，注册本身仍算成功，页面会提示手动登录。
- 网页端不会伪造验证码通过，也不会绕过上游校验。

### 运营开关

如果注册页没有显示邮箱验证码或邀请码，先去后台检查 `regConfig` 对应开关，而不是改前端。生产环境可以用下面的命令核对 API 返回：

```bash
curl -s https://你的域名/api/auth/register/config
```

返回示例：

```json
{"code":1,"data":{"isEmail":0,"isInvite":0,"isPhone":0}}
```

具体字段和当前运营配置的核对记录见 [API_ISSUES.md](_analysis/API_ISSUES.md)。

## 安全说明

- `.env` 已被 `.gitignore` 和 `.dockerignore` 排除，不要提交。
- `NUXT_SESSION_SECRET` 每套部署单独生成；泄露后立即轮换，并让所有用户重新登录/刷新资料。
- `NUXT_CLAIM_SECRET` 只在服务端使用；不要打进任何客户端包。
- 只把 3000 端口绑定在 `127.0.0.1`，公网只开放 80/443。
- 反向代理必须传递 `Host`、`X-Forwarded-Proto`、`X-Forwarded-For`。
- 上传路由限制为 10MB；如果使用 Nginx，请在面板把上传限制设为不低于这个值。
- 生产环境建议开启容器日志轮转（compose 已配置 10MB × 3）。
- 升级前备份 `.env`；业务数据在上游，网页端没有本地数据库需要迁移。

## 常见问题

| 现象 | 优先检查 |
| --- | --- |
| 启动时报 `NUXT_SESSION_SECRET is required` | `.env` 没有创建，或 compose 没有读到 `.env` |
| 登录成功但页面仍显示未登录 | 反向代理没有传 `X-Forwarded-Proto: https`，或 cookie 被浏览器拒绝 |
| API 返回“应用不存在或密钥错误” | `NUXT_PUBLIC_MULTI_APP_KEY` 不是当前授权应用，或使用了旧版接口 |
| API 返回 403/域名未授权 | `NUXT_API_HOST` 不是 API 提供方登记的域名，或服务器出口 IP 不在白名单 |
| 注册页没有验证码/邀请码 | 后台 `regConfig` 的 `isEmail` / `isInvite` 未开启，不是前端 bug |
| 签到/任务领奖失败 | `NUXT_CLAIM_SECRET` 与后台 `taskSystem.claimSecret` 不一致 |
| `docker compose` 报 `.output` 不存在 | 没有先执行 `pnpm build` |
| 上传大图失败 | 面板里的上传限制小于 10MB，或上游上传服务不可达 |

更多排查命令见 [部署教程](docs/DEPLOYMENT.md#常见问题)。

## 目录结构

```text
web/
├─ assets/css/          设计 token、基础样式、页面样式
├─ components/          通用组件与业务组件
├─ composables/         useAuth / useBff / useTheme 等
├─ layouts/             全站布局、顶栏、导航抽屉
├─ middleware/          路由守卫
├─ pages/               页面路由
├─ public/              静态资源与自托管字体
├─ server/
│  ├─ api/              BFF 路由：登录、注册、反代、上传
│  └─ utils/            上游请求、会话签名、鉴权、领奖签名
├─ types/               API 与会话类型
├─ docs/                排版规范、部署文档
├─ install.sh            CentOS 一键部署脚本
├─ Dockerfile
├─ docker-compose.yml
├─ nuxt.config.ts
└─ .env.example
```

## 文档

- [安装与部署教程](docs/DEPLOYMENT.md)
- [排版规范](docs/typography.md)
- [API 问题与运营配置核对](_analysis/API_ISSUES.md)

## 授权与再分发

本项目采用 [ViceTable Web License 1.0](LICENSE)，中文参考译文见 [LICENSE.zh-CN.md](LICENSE.zh-CN.md)。

这份协议是**源码可见授权**，不是 OSI 开源许可证。简单说：

- 允许学习、修改、二开；
- 允许自行部署，允许商业化运营并向用户收费；
- 不允许把原版或修改版再分发、转售、出租、再许可；
- 不允许把代码或构建产物交付给客户、外包人员或第三方；
- 不允许直接拿本项目或修改版售卖；
- 必须保留版权和许可声明；
- StarPro API、后台、App、商标和第三方素材不在本协议授权范围内。

公开可见不等于授权再分发。超出上述范围的授权，需要单独联系版权持有人。
