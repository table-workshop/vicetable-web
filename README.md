# ViceTable Web

ViceTable 的网页端：面向 GTA6 玩家社区的 Nuxt 3 应用，覆盖首页、圈子、帖子、动态、榜单、商城、消息、用户主页、登录注册和个人中心。

**仓库：** <https://github.com/table-workshop/vicetable-web>

**授权：** 源码可见，允许二开和商业化运营；禁止分发、转售。详见 [LICENSE](LICENSE)。

仓库只包含网页前端与同源 BFF。StarPro API、管理后台、数据库、邮件服务、对象存储和 App 客户端不在本仓库中分发。

## 安装方式

本项目只通过 `install.sh` 安装。脚本会准备源码、收集配置、构建并启动容器；**不需要提前修改 `.env`、手动构建、手动执行 Docker 命令，也不需要安装完成后再去改文件填 API 或后台地址。**

### 服务器要求

- CentOS 7 / 8 / 9，x86_64 或 aarch64
- root 权限
- 建议至少 2 GB 内存、5 GB 可用磁盘
- 已安装 Nginx（脚本只检测，不安装、不修改）
- 可访问 Docker Hub、GitHub 和你的 API 服务

### 一键安装

在服务器上执行：

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh
sudo bash /tmp/install.sh
```

如果 `install.sh` 已经在项目目录中，也可以直接执行：

```bash
sudo bash install.sh
```

脚本会自动：

1. 检查系统、架构、内存、磁盘和端口；
2. 检测 Docker / Docker Compose，缺失时给出安装选项；
3. 没有源码时自动获取源码到 `/www/wwwroot/vicetable-web`；
4. 依次询问并校验你的 **API 域名、API Origin、StarPro 后台域名、多应用 appKey、签到 claimSecret、网页端口**；
5. 自动生成会话密钥，并写入权限为 `600` 的 `.env`；
6. 在 Node 22 容器中构建 `.output`；
7. 启动容器并检查本机端口是否可访问。

所有部署相关配置都在安装过程中填写，脚本会写入服务端 `.env`；源码中不包含任何作者域名、作者 appKey 或作者后台地址。

### 安装后配置 Nginx

脚本不会安装 Nginx，也不会创建宝塔站点。容器默认只监听 `127.0.0.1:3000`，需要在宝塔面板或 Nginx 中把站点反向代理到该地址，并配置 SSL。

反向代理需要传递：

```text
Host
X-Forwarded-Proto
X-Forwarded-For
```

上传接口限制为 10 MB，Nginx 的 `client_max_body_size` 不应低于这个值。

### 更新

在安装目录执行：

```bash
sudo bash install.sh --update
```

脚本会更新代码、重新构建并重启容器。自动更新需要服务器已安装 Git；非 Git 安装可重新执行安装脚本。

### 日志与验收

- 安装日志：`/var/log/vicetable-web-install.log`
- 容器状态：脚本结束时会输出检查结果
- 本机检查：`http://127.0.0.1:<你填写的端口>/`
- 公网访问：完成 Nginx 反向代理和 SSL 后，通过你的站点域名访问

## 配置从哪里来

安装时会要求填写以下信息，均由你的 StarPro 服务提供方给出：

| 安装项 | 用途 |
| --- | --- |
| API 域名 | 服务端请求上游时使用的 `Host`，必须是已授权域名 |
| API Origin | 上游 API 的完整 http(s) 源站；默认由 API 域名推导 |
| StarPro 后台域名 | 头衔插件、轮播广告等服务端访问后台时使用 |
| 多应用 appKey | 你有权使用的多应用 V2 应用 key |
| claimSecret | 与后台 `taskSystem.claimSecret` 一致的签到/领奖签名密钥 |
| 网页端口 | 容器映射到宿主机的端口，默认 `3000` |

这些值不需要在源码、页面或 compose 文件里手工查找和替换。安装脚本会统一收集并写入 `.env`。

## 配置缺失时的行为

如果服务端没有拿到 API 域名或后台域名，相关接口会返回明确的“未配置”错误，不会静默连接到任何作者环境，也不会回退到示例域名。

## 安全说明

- `.env` 已被 `.gitignore` 和 `.dockerignore` 排除，不要提交。
- 每套部署的 `NUXT_SESSION_SECRET` 由安装脚本单独生成。
- `NUXT_CLAIM_SECRET` 只在服务端使用，不会进入客户端包。
- 容器只绑定 `127.0.0.1`，公网只开放 80/443。
- 升级前备份 `.env`；业务数据在上游，网页端没有本地数据库需要迁移。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 启动时报配置缺失 | 重新执行 `install.sh`，按提示填写 API/后台配置 |
| 登录成功但页面未登录 | 检查 Nginx 是否传递 `X-Forwarded-Proto: https` |
| API 返回域名未授权 | 检查安装时填写的 API 域名是否为提供方登记的域名 |
| 头衔插件提示未配置后台域名 | 重新执行安装脚本补填 StarPro 后台域名 |
| 上传大图失败 | 检查 Nginx 上传限制是否低于 10 MB |
| 需要更新 | 在安装目录执行 `sudo bash install.sh --update` |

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
├─ docs/                排版规范、安装说明
├─ install.sh           CentOS 一键安装脚本
├─ Dockerfile
├─ docker-compose.yml
├─ nuxt.config.ts
└─ .env.example
```

## 文档

- [安装说明](docs/DEPLOYMENT.md)
- [排版规范](docs/typography.md)

## 授权与再分发

本项目采用 [ViceTable Web License 1.0](LICENSE)，中文参考译文见 [LICENSE.zh-CN.md](LICENSE.zh-CN.md)。

- 允许学习、修改、二开；
- 允许自行部署和商业化运营；
- 不允许分发、转售、出租、再许可原版或修改版；
- 必须保留版权和许可声明；
- StarPro API、后台、App、商标和第三方素材不在本协议授权范围内。
