FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.cjs room.js plans.cjs ./
COPY web/ ./web/
CMD ["node", "--max-old-space-size=96", "server.cjs"]
