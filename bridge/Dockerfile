FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    CHROMIUM_PATH=/usr/bin/chromium \
    BRIDGE_DATA_DIR=/data

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
       chromium ca-certificates fonts-liberation \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data

WORKDIR /app/bridge

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY dist/page.bundle.js ./dist/page.bundle.js
COPY src/supervisor.mjs ./src/supervisor.mjs

VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:18992/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "src/supervisor.mjs"]
