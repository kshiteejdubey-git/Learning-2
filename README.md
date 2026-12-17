# LMS SaaS Platform

Multi-Tenant **SaaS & White-Label LMS Platform** built with a single reusable TypeScript monorepo.

## Project Structure

```text
lms-platform/
  apps/
    web/        # Next.js (App Router + Tailwind CSS) multi-tenant frontend
    api/        # NestJS modular monolith backend + Prisma + Swagger
    mobile/     # React Native (Expo) SaaS & White-Label mobile app
  packages/
    shared/     # Shared utilities and response helpers
    types/      # Shared TypeScript interfaces and enums
    config/     # Shared constants and Zod environment validation
  infrastructure/
    docker/     # Docker Compose (PostgreSQL + Redis) & production Dockerfiles
    deployment/ # Cloud & CI/CD deployment documentation
  docs/         # Architecture and engineering documentation
```

## Prerequisites

- **Node.js** `>= 20.0.0`
- **npm** `>= 10.0.0`
- **Docker** & **Docker Compose** (for local PostgreSQL and Redis)

## Quick Start

1. **Install dependencies:**

   ```bash
   cd lms-platform
   npm install
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

3. **Start PostgreSQL & Redis:**

   ```bash
   npm run docker:up
   ```

4. **Generate Prisma Client & run migrations:**

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. **Build shared packages and applications:**

   ```bash
   npm run build
   ```

6. **Run in development mode:**

   ```bash
   # Terminal 1 - Backend API (http://localhost:4000)
   npm run dev:api

   # Terminal 2 - Frontend Web (http://localhost:3000)
   npm run dev:web
   ```

## Key Endpoints

| Service | Endpoint | Description |
| :--- | :--- | :--- |
| **Web App** | `http://localhost:3000` | Multi-tenant Next.js web application |
| **Web Health** | `http://localhost:3000/api/health` | Frontend health check |
| **API Base** | `http://localhost:4000/api/v1` | NestJS REST API |
| **API Health** | `http://localhost:4000/api/v1/health` | API + PostgreSQL health check |
| **API Liveness** | `http://localhost:4000/api/v1/health/live` | Liveness probe |
| **API Readiness** | `http://localhost:4000/api/v1/health/ready` | Readiness probe (requires DB) |
| **Swagger Docs** | `http://localhost:4000/docs` | Interactive OpenAPI documentation |

## Code Quality Commands

- `npm run lint` — Run ESLint across all apps and packages
- `npm run format:check` — Check formatting with Prettier
- `npm run typecheck` — Run TypeScript typechecking across workspaces

# Learning-2
