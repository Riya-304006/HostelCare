# syntax=docker/dockerfile:1

# -----------------------------------------------------------------------------
# Stage 1: Install dependencies
# -----------------------------------------------------------------------------
FROM node:20-bookworm-slim AS deps
WORKDIR /app

# Install OpenSSL and CA certificates required by Prisma
RUN apt-get update -y && \
    apt-get install -y --no-install-recommends openssl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

# Copy dependency manifests and Prisma schema so postinstall succeeds
COPY package.json package-lock.json ./
COPY prisma ./prisma/

RUN npm ci

# -----------------------------------------------------------------------------
# Stage 2: Build the Next.js standalone application
# -----------------------------------------------------------------------------
FROM node:20-bookworm-slim AS builder
WORKDIR /app

RUN apt-get update -y && \
    apt-get install -y --no-install-recommends openssl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js telemetry disabled for builds
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Run prisma generate and next build (standalone mode enabled in next.config.mjs)
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 3: Production runner
# -----------------------------------------------------------------------------
FROM node:20-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update -y && \
    apt-get install -y --no-install-recommends openssl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

# Copy Next.js standalone output and static assets
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Copy seed SQLite database and Prisma schema for volume initialization
COPY --from=builder /app/prisma ./prisma

# Copy initial attachment files for volume initialization
COPY --from=builder /app/private_uploads ./private_uploads

# Copy startup orchestration script and ensure executable permissions
COPY --from=builder /app/scripts/start-production.sh ./scripts/start-production.sh
RUN chmod +x ./scripts/start-production.sh

# Ensure no environment secrets leak into the final container image
RUN rm -f .env .env.*

EXPOSE 3000

CMD ["sh", "scripts/start-production.sh"]
