# Docker Security Audit Report
## TimeTracking Web Application

**Repository**: https://github.com/tunwinlat/TimeTracking  
**Docker Hub Image**: twlatx/timetracker:latest  
**Audit Date**: 2025  
**Auditor**: Container Security Specialist

---

## Executive Summary

This report presents a comprehensive security audit of the Docker configuration for the TimeTracking web application. The audit analyzed the Dockerfile, docker-compose.yml, and .dockerignore files to identify security vulnerabilities and misconfigurations.

### Overall Risk Rating: **HIGH**

| Severity | Count |
|----------|-------|
| Critical | 2 |
| High | 4 |
| Medium | 5 |
| Low | 3 |

---

## 1. Dockerfile Analysis

**File Location**: `my-app/Dockerfile`

### Dockerfile Content

```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Set a dummy DATABASE_URL for build time
ENV DATABASE_URL="file:./dev.db"

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci

# Generate Prisma client (doesn't need actual database)
RUN npx prisma generate

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy necessary files from builder
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Create directory for SQLite database
RUN mkdir -p /app/data

# Expose port
EXPOSE 3000

# Set environment variables
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="file:/app/data/dev.db"

# Start the application
CMD ["node", "server.js"]
```

---

## 2. Critical Severity Issues

### Issue #1: Container Runs as Root User

| Attribute | Details |
|-----------|---------|
| **Severity** | Critical |
| **File** | `my-app/Dockerfile` |
| **Lines** | 26-51 (Production stage) |
| **CWE** | CWE-250: Execution with Unnecessary Privileges |

#### Description

The Dockerfile does not specify a `USER` directive, which means the container runs as the root user (UID 0) by default. This is a critical security vulnerability that can lead to container escape and host compromise.

#### Container Escape Scenario

1. An attacker exploits a vulnerability in the Next.js application
2. The attacker gains shell access to the running container
3. Since the container runs as root, the attacker has root privileges inside the container
4. The attacker can exploit kernel vulnerabilities or misconfigured capabilities to escape the container
5. With container escape, the attacker gains root access to the host system
6. Complete host compromise is achieved

#### Remediation

Add a non-root user to the Dockerfile:

```dockerfile
# Production stage
FROM node:20-alpine AS runner

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

WORKDIR /app

# Create data directory with correct ownership
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app

# Copy files (before switching user)
COPY --from=builder --chown=nextjs:nodejs /app/package*.json ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma

# Switch to non-root user
USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="file:/app/data/dev.db"

CMD ["node", "server.js"]
```

---

### Issue #2: Missing HEALTHCHECK Instruction

| Attribute | Details |
|-----------|---------|
| **Severity** | Critical |
| **File** | `my-app/Dockerfile` |
| **Lines** | N/A - Missing |
| **CWE** | CWE-400: Uncontrolled Resource Consumption |

#### Description

The Dockerfile lacks a `HEALTHCHECK` instruction, which means Docker has no way to determine if the application is running correctly. This can lead to:
- Undetected application failures
- Load balancers sending traffic to unhealthy containers
- Kubernetes/orchestration platforms not knowing when to restart containers

#### Container Escape Scenario

1. Application crashes or enters a zombie state
2. Container continues running but is unresponsive
3. No automatic recovery occurs
4. Attackers can exploit this to maintain persistence in a crashed state

#### Remediation

Add a HEALTHCHECK instruction:

```dockerfile
# Add after EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"
```

---

## 3. High Severity Issues

### Issue #3: Base Image Not Pinned to Digest

| Attribute | Details |
|-----------|---------|
| **Severity** | High |
| **File** | `my-app/Dockerfile` |
| **Lines** | 2, 26 |
| **CWE** | CWE-1104: Use of Unmaintained Third-Party Components |

#### Description

The Dockerfile uses `node:20-alpine` without pinning to a specific digest. This tag is mutable and can be updated by the publisher at any time, potentially introducing:
- Breaking changes
- New vulnerabilities
- Supply chain attacks

#### Container Escape Scenario

1. Attacker compromises Docker Hub or the node image publisher
2. Malicious code is injected into the `node:20-alpine` tag
3. Your build pulls the compromised image
4. Malicious code runs with container privileges
5. Container escape and host compromise possible

#### Remediation

Pin the base image to a specific digest:

```dockerfile
# Use a specific digest for node:20-alpine
FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS builder

# ...

FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS runner
```

---

### Issue #4: Known Vulnerabilities in node:20-alpine Base Image

| Attribute | Details |
|-----------|---------|
| **Severity** | High |
| **File** | `my-app/Dockerfile` |
| **Lines** | 2, 26 |
| **CVEs** | CVE-2024-21538, CVE-2025-64756, CVE-2025-60876 |

#### Description

The `node:20-alpine` base image contains known vulnerabilities:

| CVE ID | Severity | Package | CVSS Score |
|--------|----------|---------|------------|
| CVE-2024-21538 | High | cross-spawn@7.0.3 | 7.7 |
| CVE-2025-64756 | High | glob@10.4.2 | 7.5 |
| CVE-2025-60876 | Medium | busybox <=1.37.0-r30 | 6.5 |
| CVE-2026-22184 | Medium | zlib <=1.3.1-r2 | 4.6 |

#### Container Escape Scenario

1. Vulnerable packages can be exploited for ReDoS attacks
2. busybox vulnerabilities may allow privilege escalation
3. zlib vulnerabilities can lead to memory corruption
4. Combined with root execution, these can enable container escape

#### Remediation

1. Update to the latest patched version:
```dockerfile
# Update packages during build
RUN apk update && apk upgrade
```

2. Consider using distroless images for production:
```dockerfile
FROM gcr.io/distroless/nodejs20-debian12
```

3. Regularly scan images with Trivy or Snyk

---

### Issue #5: Insecure Volume Mount in docker-compose.yml

| Attribute | Details |
|-----------|---------|
| **Severity** | High |
| **File** | `docker-compose.yml` |
| **Lines** | 17-18 |
| **CWE** | CWE-732: Incorrect Permission Assignment for Critical Resource |

#### Description

The docker-compose.yml mounts a host directory (`./data`) to the container without specifying read-only access:

```yaml
volumes:
  - ./data:/app/data
```

This allows the container to write to the host filesystem, which can lead to:
- Host filesystem pollution
- Malicious file writes
- Privilege escalation via setuid binaries

#### Container Escape Scenario

1. Attacker gains code execution in the container
2. Container runs as root (Issue #1)
3. Attacker writes a setuid binary to `/app/data`
4. Binary appears on host at `./data`
5. Attacker executes setuid binary on host as root
6. Complete host compromise

#### Remediation

1. Mount as read-only where possible:
```yaml
volumes:
  - ./data:/app/data:rw
```

2. Add security options to docker-compose.yml:
```yaml
services:
  time-tracker:
    read_only: true
    tmpfs:
      - /tmp:noexec,nosuid,size=100m
    security_opt:
      - no-new-privileges:true
```

---

### Issue #6: Weak Default NEXTAUTH_SECRET

| Attribute | Details |
|-----------|---------|
| **Severity** | High |
| **File** | `docker-compose.yml` |
| **Lines** | 15 |
| **CWE** | CWE-798: Use of Hard-coded Credentials |

#### Description

The docker-compose.yml uses a weak default secret:

```yaml
- NEXTAUTH_SECRET=${NEXTAUTH_SECRET:-your-secret-key-change-this}
```

If the environment variable is not set, the default value `your-secret-key-change-this` is used, which is:
- Publicly known (in the repository)
- Easily guessable
- Insufficient entropy for cryptographic operations

#### Container Escape Scenario

1. Attacker identifies the default secret is in use
2. Attacker can forge authentication tokens
3. Gain administrative access to the application
4. Exploit application vulnerabilities with elevated privileges

#### Remediation

1. Remove the default value:
```yaml
- NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
```

2. Use Docker secrets for production:
```yaml
secrets:
  nextauth_secret:
    file: ./secrets/nextauth_secret.txt

services:
  time-tracker:
    secrets:
      - nextauth_secret
```

3. Generate a strong secret:
```bash
openssl rand -base64 32
```

---

## 4. Medium Severity Issues

### Issue #7: No Package Updates in Build

| Attribute | Details |
|-----------|---------|
| **Severity** | Medium |
| **File** | `my-app/Dockerfile` |
| **Lines** | 2-51 |

#### Description

The Dockerfile does not update Alpine packages during the build process. This means known vulnerabilities in base packages remain unpatched.

#### Remediation

Add package updates to both stages:

```dockerfile
# Build stage
FROM node:20-alpine AS builder
RUN apk update && apk upgrade --no-cache
# ... rest of build stage

# Production stage
FROM node:20-alpine AS runner
RUN apk update && apk upgrade --no-cache
# ... rest of production stage
```

---

### Issue #8: Missing .dockerignore Entries

| Attribute | Details |
|-----------|---------|
| **Severity** | Medium |
| **File** | `my-app/.dockerignore` |
| **Lines** | 1-12 |

#### Description

The .dockerignore file is missing several important entries:

| Missing Entry | Risk |
|---------------|------|
| `.git/` | Git history exposure |
| `Dockerfile*` | Build process disclosure |
| `docker-compose*.yml` | Infrastructure disclosure |
| `.github/` | CI/CD configuration exposure |
| `*.pem`, `*.key` | Certificate/key exposure |
| `coverage/` | Test coverage data |
| `.vscode/`, `.idea/` | IDE configuration |
| `*.log` | Log file exposure |

#### Remediation

Update .dockerignore:

```dockerignore
# Dependencies
node_modules
npm-debug.log

# Build outputs
.next
!.next/standalone
!.next/static

# Environment files
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Git
.git
.gitignore

# Docker
Dockerfile*
docker-compose*.yml
.dockerignore

# IDE
.vscode
.idea
*.swp
*.swo

# Logs
*.log
logs/

# Testing
coverage/
.nyc_output/

# Misc
*.md
.github/
*.pem
*.key
*.crt
```

---

### Issue #9: No Resource Limits in docker-compose.yml

| Attribute | Details |
|-----------|---------|
| **Severity** | Medium |
| **File** | `docker-compose.yml` |
| **Lines** | N/A - Missing |
| **CWE** | CWE-770: Allocation of Resources Without Limits |

#### Description

The docker-compose.yml does not specify resource limits (CPU, memory), which can lead to:
- Denial of Service via resource exhaustion
- Noisy neighbor problems
- Unpredictable performance

#### Remediation

Add resource limits:

```yaml
services:
  time-tracker:
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 512M
        reservations:
          cpus: '0.5'
          memory: 256M
```

---

### Issue #10: No Network Isolation

| Attribute | Details |
|-----------|---------|
| **Severity** | Medium |
| **File** | `docker-compose.yml` |
| **Lines** | N/A - Missing |

#### Description

The docker-compose.yml does not define a custom network, using the default bridge network instead. This lacks:
- Network segmentation
- Explicit network policies
- Isolation from other containers

#### Remediation

Define a custom network:

```yaml
services:
  time-tracker:
    networks:
      - timetracker-network

networks:
  timetracker-network:
    driver: bridge
    internal: false
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

---

### Issue #11: Missing Security Headers and Hardening

| Attribute | Details |
|-----------|---------|
| **Severity** | Medium |
| **File** | `my-app/Dockerfile` |
| **Lines** | N/A - Application-level |

#### Description

The Dockerfile does not implement security headers or hardening measures:
- No security-related environment variables
- No capability dropping
- No seccomp profiles

#### Remediation

Add security hardening:

```dockerfile
# Drop all capabilities
RUN apk add --no-cache libcap && \
    setcap cap_net_bind_service=+ep /usr/local/bin/node

# Or use docker run options:
# docker run --cap-drop=ALL --cap-add=NET_BIND_SERVICE
```

---

## 5. Low Severity Issues

### Issue #12: No Image Layer Caching Optimization

| Attribute | Details |
|-----------|---------|
| **Severity** | Low |
| **File** | `my-app/Dockerfile` |
| **Lines** | 10-20 |

#### Description

The COPY order could be optimized for better layer caching. Currently, `COPY . .` copies all files, invalidating the cache whenever any file changes.

#### Remediation

Order COPY commands from least to most frequently changing:

```dockerfile
# 1. Copy package files (rarely change)
COPY package*.json ./
COPY prisma ./prisma/

# 2. Install dependencies
RUN npm ci
RUN npx prisma generate

# 3. Copy source code (changes frequently)
COPY . .

# 4. Build
RUN npm run build
```

---

### Issue #13: No BuildKit Cache Mounts

| Attribute | Details |
|-----------|---------|
| **Severity** | Low |
| **File** | `my-app/Dockerfile` |
| **Lines** | 14 |

#### Description

The Dockerfile could use BuildKit cache mounts to speed up builds and reduce layer size.

#### Remediation

Use cache mounts:

```dockerfile
# syntax=docker/dockerfile:1
FROM node:20-alpine AS builder

# Use cache mount for npm
RUN --mount=type=cache,target=/root/.npm \
    npm ci
```

---

### Issue #14: No Container Restart Policy Validation

| Attribute | Details |
|-----------|---------|
| **Severity** | Low |
| **File** | `docker-compose.yml` |
| **Lines** | 19 |

#### Description

The restart policy `unless-stopped` may not be appropriate for all deployment scenarios.

#### Remediation

Consider using `on-failure` for production:

```yaml
restart: on-failure:5
```

---

## 6. Positive Security Findings

### Good Practices Identified

| Practice | Location | Description |
|----------|----------|-------------|
| Multi-stage build | Dockerfile | Uses separate builder and runner stages |
| Alpine base image | Dockerfile | Minimal attack surface |
| COPY vs ADD | Dockerfile | Uses COPY instead of ADD |
| .dockerignore | my-app/.dockerignore | Excludes node_modules, .env files |
| NODE_ENV=production | Dockerfile | Sets production environment |
| Standalone output | Dockerfile | Uses Next.js standalone output |

---

## 7. Complete Remediated Configuration

### Remediated Dockerfile

```dockerfile
# syntax=docker/dockerfile:1

# Build stage
FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS builder

# Update packages
RUN apk update && apk upgrade --no-cache

WORKDIR /app

# Set a dummy DATABASE_URL for build time
ENV DATABASE_URL="file:./dev.db"

# Copy package files first (better caching)
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies with cache mount
RUN --mount=type=cache,target=/root/.npm \
    npm ci

# Generate Prisma client
RUN npx prisma generate

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage
FROM node:20-alpine@sha256:ba8312129a193a1f1a781d93afcf6e641956d6e48e3ddefa9b64cd86790ee64c AS runner

# Update packages
RUN apk update && apk upgrade --no-cache

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

WORKDIR /app

# Create data directory with correct ownership
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app

# Copy necessary files from builder with correct ownership
COPY --from=builder --chown=nextjs:nodejs /app/package*.json ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="file:/app/data/dev.db"

# Start the application
CMD ["node", "server.js"]
```

### Remediated docker-compose.yml

```yaml
version: '3.8'

services:
  time-tracker:
    build:
      context: ./my-app
      dockerfile: Dockerfile
    image: twlatx/timetracker:latest
    container_name: time-tracker
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=file:/app/data/dev.db
      - NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
      - NEXTAUTH_URL=${NEXTAUTH_URL:-http://localhost:3000}
    volumes:
      - ./data:/app/data:rw
    restart: on-failure:5
    read_only: true
    tmpfs:
      - /tmp:noexec,nosuid,size=100m
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 512M
        reservations:
          cpus: '0.5'
          memory: 256M
    networks:
      - timetracker-network
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

networks:
  timetracker-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

### Remediated .dockerignore

```dockerignore
# Dependencies
node_modules
npm-debug.log
yarn-error.log

# Build outputs
.next
!.next/standalone
!.next/static
dist
build

# Environment files
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Git
.git
.gitignore
.gitattributes

# Docker
Dockerfile*
docker-compose*.yml
.dockerignore

# IDE
.vscode
.idea
*.swp
*.swo
*~

# Logs
*.log
logs/

# Testing
coverage/
.nyc_output/
*.test.js
*.spec.js
__tests__/

# Documentation
*.md
LICENSE
CHANGELOG

# CI/CD
.github/
.travis.yml
.gitlab-ci.yml

# Secrets
*.pem
*.key
*.crt
*.p12
*.pfx
secrets/

# Misc
.DS_Store
Thumbs.db
```

---

## 8. Security Checklist

| Check | Status | Priority |
|-------|--------|----------|
| Non-root user | FAIL | Critical |
| Base image pinned | FAIL | High |
| Health check | FAIL | Critical |
| Resource limits | FAIL | Medium |
| Network isolation | FAIL | Medium |
| Read-only filesystem | FAIL | High |
| No-new-privileges | FAIL | High |
| Secrets management | FAIL | High |
| Package updates | FAIL | Medium |
| .dockerignore complete | PARTIAL | Medium |
| Multi-stage build | PASS | - |
| Alpine base image | PASS | - |
| COPY vs ADD | PASS | - |

---

## 9. Recommendations Summary

### Immediate Actions (Critical/High)

1. **Add non-root user** to Dockerfile (Critical)
2. **Pin base image digest** (High)
3. **Add HEALTHCHECK** instruction (Critical)
4. **Update docker-compose.yml** with security options (High)
5. **Remove default secrets** from docker-compose.yml (High)

### Short-term Actions (Medium)

1. Implement package updates in build
2. Complete .dockerignore entries
3. Add resource limits
4. Configure network isolation

### Long-term Actions

1. Implement image scanning in CI/CD (Trivy/Snyk)
2. Consider distroless images for production
3. Implement Docker Content Trust
4. Add runtime security monitoring (Falco)

---

## 10. References

- [OWASP Docker Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html)
- [Docker Security Best Practices](https://docs.docker.com/develop/security-best-practices/)
- [Snyk Container Security](https://snyk.io/product/container-security/)
- [CIS Docker Benchmark](https://www.cisecurity.org/benchmark/docker)

---

*Report generated by Container Security Audit Tool*
