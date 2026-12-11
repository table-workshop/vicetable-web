# ViceTable Web 安装

只支持通过 `install.sh` 安装。脚本负责获取源码、填写配置、构建和启动容器；不要手动创建 `.env`、手动构建或安装后再改源码。

## 1. 执行安装

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh && sudo bash /tmp/install.sh
```

要求：CentOS 7/8/9、root 权限、已安装 Nginx，能访问 GitHub、Docker Hub 和你的 API 服务。

## 2. 填写配置

安装过程中按提示填写：

| 项目 | 说明 |
| --- | --- |
| API 域名 | 只填域名，例如 `api.example.com` |
| API Origin | 例如 `https://api.example.com`，直接回车时由 API 域名推导 |
| StarPro 后台域名 | 例如 `https://admin.example.com` |
| 多应用 appKey | API 提供方分配的 appKey |
| claimSecret | 与后台 `taskSystem.claimSecret` 一致 |
| 网页端口 | 默认 `3000` |

脚本会生成 `.env`（权限 `600`），构建 `.output`，启动 `vicetable-web` 容器并检查本机端口。

## 3. Nginx 反向代理

二选一，不要同时配置。

### 方案 A：宝塔反向代理面板（推荐）

网站 → 设置 → 反向代理 → 目标 URL 填 `http://127.0.0.1:3000`，保存后在站点配置的 `server {}` 中补一行：

```nginx
client_max_body_size 10m;
```

### 方案 B：宝塔伪静态

新站点通常没有 `location /`，直接把下面整段放进伪静态即可。如果之前配置过反向代理，站点配置里已经有 `location /`，才需要先删除旧的，避免重复。

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 10m;
}
```

伪静态里不能写 `server {}`。方案 A 和方案 B 不能同时存在 `location /`，否则 Nginx 会报重复 location。默认端口是 `3000`，安装时改过端口才需要改这一处。

## 4. 验收

```bash
curl -I http://127.0.0.1:3000/
```

安装日志：

```text
/var/log/vicetable-web-install.log
```

## 5. 更新

```bash
cd /www/wwwroot/vicetable-web
sudo bash install.sh --update
```
