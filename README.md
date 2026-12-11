# ViceTable Web

ViceTable 的网页端，基于 Nuxt 3，包含首页、圈子、帖子、动态、榜单、商城、消息、用户主页、登录注册和个人中心。

仓库：<https://github.com/table-workshop/vicetable-web>

## 一键安装

要求：CentOS 7/8/9、root 权限、已安装 Nginx，能访问 GitHub、Docker Hub 和你的 API 服务。

```bash
curl -fL https://raw.githubusercontent.com/table-workshop/vicetable-web/main/install.sh -o /tmp/install.sh
sudo bash /tmp/install.sh
```

安装时填写：

| 项目 | 说明 |
| --- | --- |
| API 域名 | API 提供方分配的域名，不带协议和路径 |
| API Origin | API 的 http(s) 源站，直接回车时由 API 域名推导 |
| StarPro 后台域名 | 头衔、广告等服务端访问后台时使用 |
| 多应用 appKey | 你的多应用 V2 appKey |
| claimSecret | 与后台 `taskSystem.claimSecret` 一致 |
| 网页端口 | 默认 `3000` |

脚本会自动生成 `.env`、构建 `.output`、启动容器并做本机健康检查。不要手动修改源码里的 API、后台地址或 key。

## Nginx 反向代理

将 `web.example.com`、证书路径和端口替换成你的实际值。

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

宝塔面板：网站 → 反向代理 → 目标 URL 填 `http://127.0.0.1:3000`，再申请 SSL 并开启强制 HTTPS。必须保留 `Host` 和 `X-Forwarded-Proto`。

## 更新与日志

```bash
cd /www/wwwroot/vicetable-web
sudo bash install.sh --update
```

安装日志：`/var/log/vicetable-web-install.log`

本机检查：`curl -I http://127.0.0.1:3000/`

## 配置来源

所有部署配置都由 `install.sh` 在安装时询问并写入 `.env`。未配置 API 域名或后台域名时，相关接口会明确报“未配置”，不会连接任何默认或作者环境。

## 授权

源码可见，允许二开和商业化运营；禁止分发、转售。详见 [LICENSE](LICENSE)。
