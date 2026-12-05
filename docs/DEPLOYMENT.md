# ViceTable Web 安装与部署教程（CentOS 7）

> 仓库：<https://github.com/table-workshop/vicetable-web>
>
> 本文在线版：<https://github.com/table-workshop/vicetable-web/blob/main/docs/DEPLOYMENT.md>

本文只负责部署本仓库的 **ViceTable Web 网页端**。

StarAPI、Star 后台、Star App 的安装与打包不在本文范围内，请直接阅读官方文档：

| 依赖 | 官方文档 |
| --- | --- |
| StarAPI | [StarAPI安装（第一步）](https://www.yuque.com/senyun-ev0j3/starpro/sm9c2gn2l3u7zmqb) |
| Star 后台 | [Star后台搭建（第二步）](https://www.yuque.com/senyun-ev0j3/starpro/csfb0v0fm0l5sn0t) |
| Star App | [Star前端打包（第三步）](https://www.yuque.com/senyun-ev0j3/starpro/sui020bolahkvtw4) |

官方文档已明确 StarAPI 的快捷安装以 **CentOS 7.x** 为基准。本文的服务器命令同样按 CentOS 7 编写。

---

## 前置条件

在部署网页端之前，请先按官方文档完成 StarAPI 和 Star 后台，并拿到下面这些信息：

| 信息 | 用途 |
| --- | --- |
| API 的 HTTPS 地址，例如 `https://api.example.com` | 网页端 BFF 请求上游 |
| API 授权域名，例如 `api.example.com` | 请求时作为 `Host` 头发送 |
| Star 后台生成的应用 `appKey` | 多应用 V2 对接 |
| 后台 `taskSystem.claimSecret` | 签到/任务领奖签名 |
| 服务器出口 IP 是否已加入 API 白名单 | 上游访问控制 |
| 网页端域名，例如 `bbs.example.com` | 用户访问入口 |

> **不要用未授权的域名或 appKey**
>
> API 会按域名和应用校验授权。域名、appKey、IP 白名单必须由 API 提供方登记；网页端不会绕过这些校验。

---

## 部署拓扑

```text
浏览器 ── HTTPS ──▶ Nginx ──▶ ViceTable Web :3000
                                      │
                                      │ HTTPS + Host: 授权域名
                                      ▼
                                 已授权的 StarAPI
```

网页端只包含 Nuxt SSR 页面和同源 BFF，不包含 StarAPI、后台、数据库、Redis 或 App 源码。

---

## 1. 服务器要求

| 项目 | 要求 |
| --- | --- |
| 系统 | CentOS 7.x |
| CPU / 内存 | 2 核 2G 起 |
| 磁盘 | 20G 起 |
| 软件 | Docker 24+、Docker Compose v2、Nginx |
| 端口 | 80、443 对外；3000 只监听本机 |
| 域名 | `bbs.example.com`，已解析并完成备案 |

> **CentOS 7 不能直接运行 Node 22**
>
> 本项目生产环境要求 Node 22。CentOS 7 的 glibc 版本较低，直接在宿主机安装 Node 22 可能报 `GLIBC_2.28 not found`。
>
> 因此本文用 Docker 构建和运行网页端，不在 CentOS 7 宿主机上安装 Node。

---

## 2. 安装 Docker 与 Nginx

```bash
yum install -y yum-utils
yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
yum install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable --now docker
docker --version
docker compose version
```

安装 Nginx：

```bash
yum install -y epel-release
yum install -y nginx
systemctl enable --now nginx
nginx -v
```

如果服务器已经安装宝塔面板，可以直接使用宝塔的 Nginx，不必重复安装。

放行端口：

```bash
systemctl enable --now firewalld
firewall-cmd --permanent --add-service=http
firewall-cmd --permanent --add-service=https
firewall-cmd --reload
firewall-cmd --list-services
```

不要放行 3000。网页容器只绑定 `127.0.0.1:3000`，由 Nginx 转发。

---

## 3. 获取代码

仓库地址：

```text
https://github.com/table-workshop/vicetable-web.git
```

在服务器上拉取：

```bash
mkdir -p /www/wwwroot
cd /www/wwwroot
git clone https://github.com/table-workshop/vicetable-web.git vicetable-web
cd vicetable-web
git remote -v
```

`git remote -v` 应显示：

```text
origin  https://github.com/table-workshop/vicetable-web.git (fetch)
origin  https://github.com/table-workshop/vicetable-web.git (push)
```

教程和源码都在同一个仓库里，后续拉取更新即可获得最新文档。没有 Git 仓库时，把项目压缩包解压到 `/www/wwwroot/vicetable-web` 也可以。

---

## 4. 配置 `.env`

```bash
cp .env.example .env
vi .env
```

逐项填写：

```dotenv
NUXT_SESSION_SECRET=       # 32 字节以上随机值
NUXT_CLAIM_SECRET=         # 与后台 taskSystem.claimSecret 完全一致
NUXT_API_HOST=api.example.com
NUXT_API_ORIGIN=https://api.example.com
NUXT_PUBLIC_MULTI_APP_KEY=your-authorized-app-key
WEB_PORT=3000
TZ=Asia/Shanghai
```

生成会话密钥：

```bash
openssl rand -hex 32
```

三个关键点：

1. `NUXT_API_HOST` 只填域名，不带协议和路径。
2. `NUXT_API_ORIGIN` 必须带 `https://`，且不能带路径。
3. `NUXT_PUBLIC_MULTI_APP_KEY` 是应用 key，不是 API 管理 Key。

> **不要提交 `.env`**
>
> `.env` 里有会话密钥和领奖密钥。确认 `.gitignore` 已忽略它，不要把真实值写进 README、截图或聊天记录。

---

## 5. 用 Docker 构建 `.output`

CentOS 7 宿主机不装 Node，直接用 Node 22 构建容器：

```bash
docker run --rm \
  -v "$PWD":/app \
  -w /app \
  node:22-bookworm \
  bash -lc 'corepack enable && corepack prepare pnpm@9.15.0 --activate && pnpm install --frozen-lockfile && pnpm build'
chown -R "$(id -u):$(id -g)" .output
```

容器内以 root 构建，生成的 `.output` 归 root 所有，最后用 `chown` 交还给当前用户。

构建完成后检查：

```bash
ls -lh .output/server/index.mjs
```

如果构建容器下载依赖很慢，可以先在能访问 npm 的构建机上生成 `.output`，再把整个目录传到服务器；后续运行仍然使用 Docker。

---

## 6. 启动网页容器

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 web
```

本机自检：

```bash
curl -I http://127.0.0.1:3000/
curl -s http://127.0.0.1:3000/api/auth/session
```

第一条应返回 `HTTP/1.1 200`，第二条未登录时应返回 JSON，而不是 502。

---

## 7. 配置 Nginx 站点

新建 `/etc/nginx/conf.d/vicetable.conf`：

```nginx
server {
    listen 80;
    server_name bbs.example.com;

    client_max_body_size 12m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

检查并重载：

```bash
nginx -t
systemctl reload nginx
```

如果使用宝塔：在站点设置中把反向代理指向 `http://127.0.0.1:3000`，并设置 `client_max_body_size 12m`。

然后在宝塔或你的 ACME 客户端中给 `bbs.example.com` 申请 SSL，开启强制 HTTPS。

---

## 8. 验收

```bash
curl -I https://bbs.example.com/
curl -s https://bbs.example.com/api/auth/session
curl -s https://bbs.example.com/api/auth/register/config
```

浏览器检查：

1. 首页能打开，静态资源无 404。
2. 登录页能打开，登录后能进入“我的”。
3. 帖子、圈子、动态、商城数据能加载。
4. 未登录访问 `/messages/inbox` 会跳转登录。
5. 上传头像/图片不报 413。
6. 深浅主题切换正常，刷新后保持。

注册开关来自 API 的 `SProUsers/regConfig`。当前生产配置是：

```json
{"isPhone":0,"isEmail":0,"isInvite":0}
```

即邮箱验证、邀请码、手机号注册都未开启。需要开启时在 Star 后台配置；网页端只按真实配置渲染，不伪造开关。

---

## 9. 更新与回滚

从 GitHub 更新：

```bash
cd /www/wwwroot/vicetable-web
git remote -v
git fetch --all --tags

# 方式一：跟随 main
git switch main
git pull --ff-only origin main

# 方式二：切到明确版本（推荐生产使用）
# git checkout <新版本commit或tag>
```

确认版本后再构建：

```bash
git log -1 --oneline
docker run --rm -v "$PWD":/app -w /app \
  node:22-bookworm \
  bash -lc 'corepack enable && corepack prepare pnpm@9.15.0 --activate && pnpm install --frozen-lockfile && pnpm build'
chown -R "$(id -u):$(id -g)" .output
docker compose up -d --build
```

回滚：

```bash
cd /www/wwwroot/vicetable-web
git log --oneline -10
git checkout <上一个稳定commit或tag>
# 重新执行上面的 Docker 构建命令
docker compose up -d --build
```

---

## 10. 常用维护命令

```bash
docker compose ps
docker compose logs -f --tail=200 web
docker compose restart web
docker compose down
docker compose up -d
```

日志里出现上游 401/403 时，先检查：

- `NUXT_API_HOST` 是否是授权域名
- `NUXT_API_ORIGIN` 是否是可访问的 HTTPS 源站
- 服务器出口 IP 是否在 API 白名单
- `NUXT_PUBLIC_MULTI_APP_KEY` 是否是后台启用状态的应用

不要通过修改 API 或绕过域名授权来解决 401/403。

---

## 常见问题

### 网页启动报 `GLIBC_2.28 not found`

说明在 CentOS 7 宿主机直接跑了 Node 22。改用第 5 节的 Docker 构建容器，不要在宿主机安装 Node 22。

### 上传图片 413

Nginx 增加：

```nginx
client_max_body_size 12m;
```

然后：

```bash
nginx -t
systemctl reload nginx
```

### 网页登录失败

检查：

- `NUXT_API_HOST` / `NUXT_API_ORIGIN`
- API 授权域名
- `NUXT_SESSION_SECRET` 是否为空
- 服务器时间是否准确
- HTTPS 是否正常，cookie 是否被浏览器拦截

### 注册页没有邮箱验证码 / 邀请码

查看：

```bash
curl -s https://bbs.example.com/api/auth/register/config
```

返回 `isEmail=0` 时邮箱验证关闭，`isInvite=0` 时邀请码关闭。需要开启时在 Star 后台配置，网页端不绕过 API 校验。

### Docker 容器不断重启

```bash
docker compose logs --tail=200 web
```

常见原因：

- `.env` 缺少 `NUXT_SESSION_SECRET` 或 `NUXT_CLAIM_SECRET`
- `.output` 没有构建成功
- 3000 端口被占用
- 上游 API 不可达

---

## 官方文档

- [StarAPI安装（第一步）](https://www.yuque.com/senyun-ev0j3/starpro/sm9c2gn2l3u7zmqb)
- [Star后台搭建（第二步）](https://www.yuque.com/senyun-ev0j3/starpro/csfb0v0fm0l5sn0t)
- [Star前端打包（第三步）](https://www.yuque.com/senyun-ev0j3/starpro/sui020bolahkvtw4)

StarAPI、Star 后台和 App 源码为授权制程序，请通过官方渠道获取。本文只覆盖本仓库网页端的部署。
