FROM node:22-bookworm-slim
# ripgrep is the search tool Codex gets; ca-certificates lets it reach ChatGPT.
# Coolify runs its own health check with curl inside the container, and fails the deploy without it.
RUN apt-get update && apt-get install -y --no-install-recommends ripgrep ca-certificates curl tini && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
# /data holds the ChatGPT sign-in, the password and the jobs. It must be a persistent volume.
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data CODEX_BIN=/app/node_modules/.bin/codex
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["tini", "--"]
CMD ["node", "src/server.mjs"]
