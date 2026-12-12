# 运行镜像：install.sh 先在 node:22 容器内构建 .output，再构建本镜像。
# 这样生产镜像不需要 Node 构建工具链，也不会把源码、依赖和 .env 带进镜像。
FROM node:22-bookworm-slim

# Node 出站 HTTPS 需要系统 CA；slim 镜像默认不含该包。
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NITRO_PORT=3000
ENV NITRO_HOST=0.0.0.0
WORKDIR /app
COPY --chown=node:node .output ./.output
EXPOSE 3000
USER node
CMD ["node", ".output/server/index.mjs"]
