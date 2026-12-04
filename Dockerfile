# Imagem do servidor.

FROM node:24-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json prisma.config.js ./
COPY prisma ./prisma
RUN HUSKY=0 npm ci && npm cache clean --force

COPY src ./src
COPY scripts ./scripts

ENV NODE_ENV=production
# Sem o aviso de "nova versão do npm" nos logs a cada início.
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
USER node
EXPOSE 3000

# Se a migration falhar, o servidor não sobe e o Render mantém a versão anterior.
CMD ["sh", "-c", "npm run db:deploy && npm start"]
