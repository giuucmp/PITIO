FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY index.html ./
COPY scripts/pack.mjs ./scripts/
COPY src/ ./src/
COPY public/ ./public/
COPY licenses/ ./licenses/
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json server.js ./
COPY net/ ./net/
COPY src/ ./src/
COPY --from=build /app/node_modules/ws/ ./node_modules/ws/
COPY --from=build /app/dist/ ./dist/
USER node
EXPOSE 3000
CMD ["node", "server.js"]
