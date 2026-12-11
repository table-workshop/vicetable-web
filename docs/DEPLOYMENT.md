# ViceTable Web 安装

只支持通过 `install.sh` 安装。脚本负责获取源码、填写配置、构建和启动容器；不要手动创建 `.env`、手动构建或安装后再改源码。

## 1. 执行安装

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh
sudo bash /tmp/install.sh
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

将域名、证书路径和端口替换成你的实际值。

```nginx
server {
    listen 80;
    server_name web.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name web.example.com;

    ssl_certificate     /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

宝塔面板：网站 → 反向代理 → 目标 URL `http://127.0.0.1:3000`，申请 SSL 后开启强制 HTTPS。反向代理必须保留 `Host` 和 `X-Forwarded-Proto`。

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
