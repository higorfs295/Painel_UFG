# API. Debian slim (glibc) por causa dos engines do Prisma e do binário nativo do argon2.
# Node 24: LTS com suporte até abril de 2028 (o 22 acaba em abril de 2027).
FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

FROM base AS build
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json ./
COPY src ./src
# o build chama scripts/copiar-assets.mjs, que leva os JSONs do seed para dist/
COPY scripts ./scripts
# sem TypeScript, vitest e tsx na imagem final: menos para atualizar e para explorar
RUN npm run build && npm prune --omit=dev

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY package*.json ./
COPY docker-entrypoint.sh ./
# CRLF de um checkout no Windows quebraria o shebang
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh
# os arquivos continuam do root: o processo lê, mas não altera o próprio código
USER node
EXPOSE 3333
CMD ["./docker-entrypoint.sh"]
