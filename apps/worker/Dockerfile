# ============================================
# Olympus Worker - Production Dockerfile
# Multi-stage build with Bun + PM2
# ============================================

# ============================================
# Stage 1: Base with Bun
# ============================================
FROM oven/bun:1.2.19 AS base
WORKDIR /app

# Install PM2 globally
RUN bun add -g pm2

# ============================================
# Stage 2: Install Dependencies
# ============================================
FROM base AS deps

# Copy workspace configuration files
COPY package.json bun.lock* bunfig.toml ./
COPY .npmrc ./

# Copy all package.json files for workspace resolution
COPY apps/worker/package.json ./apps/worker/
COPY packages/db/package.json ./packages/db/
COPY packages/logger/package.json ./packages/logger/
COPY packages/redis/package.json ./packages/redis/
COPY packages/types/package.json ./packages/types/
COPY packages/utils/package.json ./packages/utils/
COPY packages/events/package.json ./packages/events/
COPY packages/polymarket-api/package.json ./packages/polymarket-api/
COPY packages/privy/package.json ./packages/privy/

# Install dependencies with private registry auth
ARG NPM_TASKFORCESH_TOKEN
ENV NPM_TASKFORCESH_TOKEN=$NPM_TASKFORCESH_TOKEN

# Use --copy to avoid symlinks that break in Docker multi-stage builds
RUN bun install --ignore-scripts --copy

# ============================================
# Stage 3: Build
# ============================================
FROM deps AS builder

# Copy source code
COPY packages/ ./packages/
COPY apps/worker/ ./apps/worker/

# Build the worker (tsdown bundles @trade-bot/* packages)
WORKDIR /app/apps/worker
RUN bun run build

# ============================================
# Stage 4: Production Runtime
# ============================================
FROM oven/bun:1.2.19-slim AS runner
WORKDIR /app

# Install PM2 as a local dependency for reliable access
RUN bun add pm2

# Copy built artifacts and dependencies
# tsdown only bundles @trade-bot/* packages, external deps (drizzle-orm, zod, etc.) need node_modules
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist
COPY --from=builder /app/apps/worker/package.json ./apps/worker/package.json

# Copy PM2 ecosystem config
COPY apps/worker/ecosystem.config.cjs ./apps/worker/

# Set working directory
WORKDIR /app/apps/worker

# Create logs directory for winston
RUN mkdir -p /app/apps/worker/logs

# Environment
ENV NODE_ENV=production

# Health check - verify PM2 processes are running
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD bunx pm2 list | grep -q "online" || exit 1

# Use SIGINT for graceful PM2 shutdown
STOPSIGNAL SIGINT

# Start with PM2 runtime (keeps container alive)
# Note: Running as root to avoid permission issues with node_modules symlinks
CMD ["bunx", "pm2-runtime", "start", "ecosystem.config.cjs"]
