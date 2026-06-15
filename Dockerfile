# syntax=docker/dockerfile:1

# Build stage
FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS builder

# Update packages for security
RUN apk update && apk upgrade --no-cache

WORKDIR /app

# Set a dummy DATABASE_URL for build time
ENV DATABASE_URL="file:./dev.db"

# Copy package files
COPY package.json ./
COPY prisma ./prisma/

# Install dependencies (without lock file for cross-platform compatibility)
RUN npm install --legacy-peer-deps

# Generate Prisma client (doesn't need actual database)
RUN npx prisma generate

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Compile LibSQL migration runner to JavaScript so it can run without tsx in production
RUN node scripts/compile-migrate.js

# Production stage
FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS runner

# Update packages for security
RUN apk update && apk upgrade --no-cache

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

WORKDIR /app

# Create data directory with correct ownership (must be done as root)
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app

# Copy necessary files from builder with correct ownership
COPY --from=builder --chown=nextjs:nodejs /app/package*.json ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Set environment variables
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="file:/app/data/dev.db"

# Copy entrypoint script (entrypoint was already copied as part of scripts above, but keep explicit for clarity)
COPY --from=builder --chown=nextjs:nodejs /app/scripts/docker-entrypoint.sh /app/docker-entrypoint.sh

# Fix Windows line endings (CRLF) and ensure executable
RUN tr -d '\r' < /app/docker-entrypoint.sh > /app/docker-entrypoint.sh.tmp && \
    mv /app/docker-entrypoint.sh.tmp /app/docker-entrypoint.sh && \
    chmod +x /app/docker-entrypoint.sh

# Start the application with entrypoint
ENTRYPOINT ["/app/docker-entrypoint.sh"]
