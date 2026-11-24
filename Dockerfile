# runtime-only image: 使用本机已构建的 .output（与本机 Node 24 同一 Nuxt 3 产物，纯 JS 可移植）
FROM node:22-alpine
ENV NODE_ENV=production
ENV NITRO_PORT=3000
ENV NITRO_HOST=0.0.0.0
WORKDIR /app
COPY .output ./.output
EXPOSE 3000
USER node
CMD ["node", ".output/server/index.mjs"]