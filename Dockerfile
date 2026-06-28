# ── Stage 1: Install dependencies ──────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# ── Stage 2: Build Next.js ──────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ── Stage 3: Production runner ──────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Install tsx globally for running the custom Express+Next server
RUN npm install -g tsx

# Copy everything needed to run
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Copy public folder if it exists
COPY --from=builder /app/public ./public 2>/dev/null || true

# Create writable data directories (override with volume mounts in prod)
RUN mkdir -p /data/sessions /data/bills

# Expose app port
EXPOSE 3000

# Start the custom Express + Next.js server
CMD ["npm", "run", "start"]
