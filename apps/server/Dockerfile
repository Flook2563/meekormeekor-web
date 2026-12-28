FROM node:22-alpine AS base
WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/

RUN npm install --workspace=@meekor/shared --workspace=@meekor/server

COPY packages/shared ./packages/shared
COPY apps/server ./apps/server

RUN npm run build -w @meekor/shared && npm run build -w @meekor/server

EXPOSE 4000
CMD ["npm", "run", "start", "-w", "@meekor/server"]
