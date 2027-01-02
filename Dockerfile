FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Migrations, applied by the app when it starts.
COPY --from=build /app/drizzle ./drizzle
# ffmpeg converts the video messages on "Before our call" pages; /data holds those pages and the
# lead board (and the Claude connector's refresh tokens), and is mounted as a persistent volume, so it
# has to belong to the user the server runs as.
RUN apk add --no-cache ffmpeg && mkdir -p /data/prepitch /data/leads /data/crm /data/mcp /data/showcase && chown -R node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
