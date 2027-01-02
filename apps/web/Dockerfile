FROM node:22-alpine AS base
WORKDIR /app

ARG NEXT_PUBLIC_API_URL=""
ARG NEXT_PUBLIC_SOCKET_URL=""
ARG NEXT_PUBLIC_SITE_URL="https://localhost"
ARG NEXT_PUBLIC_SITE_BRAND="meekor"
ARG NEXT_PUBLIC_PARTNER_URL=""

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_BRAND=$NEXT_PUBLIC_SITE_BRAND
ENV NEXT_PUBLIC_PARTNER_URL=$NEXT_PUBLIC_PARTNER_URL

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/

RUN npm install --workspace=@meekor/shared --workspace=@meekor/web

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

RUN npm run build -w @meekor/shared && npm run build -w @meekor/web

EXPOSE 3000
CMD ["npm", "run", "start", "-w", "@meekor/web"]
