FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY prisma ./prisma

RUN npm ci

COPY apps/web ./apps/web

ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build --workspace @event-booking/web

EXPOSE 5173

CMD ["npm", "run", "preview", "--workspace", "@event-booking/web", "--", "--host", "0.0.0.0", "--port", "5173"]
