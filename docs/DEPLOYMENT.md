# ViceTable Web 安装说明

本文只说明如何通过 `install.sh` 安装 ViceTable Web。源码获取、配置填写、构建和容器启动都由脚本完成；不需要手动创建 `.env`、手动构建，也不需要安装完成后再改源码或配置文件。

## 1. 准备服务器

- CentOS 7 / 8 / 9
- x86_64 或 aarch64
- root 权限
- 建议至少 2 GB 内存、5 GB 可用磁盘
- 已安装 Nginx（脚本只检测，不安装、不修改）
- 能访问 GitHub、Docker Hub 和你的 API 服务

如果服务器还没有 Docker，脚本在检测到缺失后会给出安装选项；也可以提前自行安装 Docker Engine 与 Compose 插件。

## 2. 执行安装脚本

在服务器上执行：

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh
sudo bash /tmp/install.sh
```

如果脚本已经在项目目录里：

```bash
sudo bash install.sh
```

脚本默认安装到 `/www/wwwroot/vicetable-web`。如果当前目录本身就是完整项目，会直接使用当前目录。

## 3. 按提示填写配置

安装过程中会依次询问：

1. **API 授权域名**：例如由 API 提供方分配的域名，只填域名，不带协议和路径。
2. **API Origin**：API 的完整 http(s) 源站；直接回车时由 API 域名推导。
3. **StarPro 后台域名**：头衔插件、广告等服务端访问后台时使用，必须是完整 origin。
4. **多应用 appKey**：你有权使用的多应用 V2 应用 key。
5. **claimSecret**：与后台 `taskSystem.claimSecret` 一致的签到/领奖签名密钥。
6. **网页端口**：容器映射到宿主机的端口，默认 `3000`。
7. Docker 镜像加速、npm 源等可选项（按服务器网络情况选择）。

脚本会自动生成会话密钥，把全部配置写入 `.env`，然后构建并启动容器。**不需要在安装完成后到处查找文件修改 API、后台地址或 key。**

如果安装目录里已有 `.env`，脚本会询问是否保留；保留时会检查必填项，缺少后台域名等配置会当场补问并写回，不会要求你手工编辑。

## 4. 配置 Nginx

脚本不会安装 Nginx、创建宝塔站点、绑定域名、申请证书或修改 Nginx 配置。安装完成后，在宝塔面板或 Nginx 中把站点反向代理到：

```text
http://127.0.0.1:3000
```

端口以安装时填写的“网页端口”为准。

反向代理需要传递：

```text
Host
X-Forwarded-Proto
X-Forwarded-For
```

上传接口限制为 10 MB，Nginx 的 `client_max_body_size` 不应低于这个值。

## 5. 验收

脚本结束时会检查本机端口。也可以手动确认：

```bash
curl -I http://127.0.0.1:3000/
```

公网访问需要等 Nginx 反向代理和 SSL 配置完成后，通过你的站点域名打开。

安装日志默认位于：

```text
/var/log/vicetable-web-install.log
```

## 6. 更新

在安装目录执行：

```bash
sudo bash install.sh --update
```

脚本会更新代码、重新构建并重启容器。自动拉取更新需要 Git；如果安装目录不是 Git 仓库，脚本会跳过 `git pull`，可重新执行安装脚本获取更新。

## 7. 常见问题

### 启动时报配置缺失

重新执行安装脚本，按提示填写 API 域名、后台域名和 appKey。不要从其他部署复制 `.env`。

### 登录成功但页面仍显示未登录

检查 Nginx 是否传递 `X-Forwarded-Proto: https`，以及浏览器是否接受了 httpOnly cookie。

### API 返回域名未授权

安装时填写的 API 域名必须是 API 提供方登记并授权给你的域名；同时检查服务器出口 IP 是否在白名单内。

### 头衔插件提示未配置后台域名

重新执行安装脚本，补填 StarPro 后台域名；脚本会更新 `.env` 并重启容器。

### 上传大图失败

检查 Nginx 的 `client_max_body_size` 是否低于 10 MB，以及上游上传服务是否可达。

### Docker 容器不断重启

查看容器日志和 `/var/log/vicetable-web-install.log`，优先确认 `.env` 是否完整、端口是否被占用、服务器是否能拉取镜像。
