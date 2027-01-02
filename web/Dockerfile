# Site em modo standalone: a imagem final leva só as dependências usadas. Node 24 é LTS até abril de 2028.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# a URL da API entra no bundle: precisa estar presente no BUILD, não só em runtime
ARG NEXT_PUBLIC_API_URL=http://localhost:3333
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p public && npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=5173
# o Docker põe o id do contêiner em HOSTNAME, e o server.js do Next escutaria só nesse nome
ENV HOSTNAME=0.0.0.0
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
# `public/` precisa existir: o COPY do Docker falha se a origem não existir, e era isso
# que quebrava `docker compose up --build` (o diretório não estava versionado).
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 5173
CMD ["node", "server.js"]
