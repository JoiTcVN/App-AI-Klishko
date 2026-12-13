# Production Dockerfile for Google Cloud Run (Node.js 22 + Vite build)
FROM node:22-slim AS base

WORKDIR /app

# Install dependencies
COPY package.json ./
RUN npm install --no-audit --no-fund

# Copy source and build frontend assets into dist/
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0

EXPOSE 8080

CMD ["npm", "start"]
