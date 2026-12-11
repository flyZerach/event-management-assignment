FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY prisma ./prisma

RUN npm ci

COPY apps/api ./apps/api

RUN npm run db:generate --workspace @event-booking/api \
  && npm run build --workspace @event-booking/api

EXPOSE 3000

CMD ["npm", "run", "start", "--workspace", "@event-booking/api"]
