# 运行镜像：先在宿主机执行 `pnpm build` 生成 .output，再构建本镜像。
# 这样生产镜像不需要 Node 构建工具链，也不会把源码、依赖和 .env 带进镜像。
FROM node:22-alpine
ENV NODE_ENV=production
ENV NITRO_PORT=3000
ENV NITRO_HOST=0.0.0.0
WORKDIR /app
COPY --chown=node:node .output ./.output
EXPOSE 3000
USER node
CMD ["node", ".output/server/index.mjs"]