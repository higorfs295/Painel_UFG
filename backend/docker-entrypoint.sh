#!/bin/sh
# Aplica as migrações pendentes e sobe a API (migrate deploy não cria migração nova).
set -e
echo "aplicando migrações"
./node_modules/.bin/prisma migrate deploy
# exec: o SIGTERM do `docker stop` chega ao Node, que fecha as conexões antes de sair
exec node dist/server.js
