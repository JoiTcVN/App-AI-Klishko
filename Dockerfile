# Production Dockerfile for Google Cloud Run (Node.js 22 + Vite build)
FROM node:22-slim AS builder

WORKDIR /app

# Install all dependencies for build
COPY package.json ./
RUN npm install --no-audit --no-fund

# Copy source code and build frontend assets into dist/
COPY . .
RUN npm run build

# Production runner stage
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0

# Install production-only dependencies to minimize container image size (< 250 MB limit)
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy built frontend assets and server backend
COPY --from=builder /app/dist ./dist
COPY server.ts ./
COPY server ./server

EXPOSE 8080

CMD ["node", "server.ts"]
