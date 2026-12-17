# Deployment Guide

## Production Topology

- **API (`apps/api`)**: Deployed as containerized NestJS service (AWS ECS Fargate or Kubernetes) using `infrastructure/docker/api.Dockerfile`.
- **Web (`apps/web`)**: Deployed on Vercel (with Domains API for custom white-label domains) or AWS CloudFront + ECS.
- **Mobile (`apps/mobile`)**: Built per tenant via Expo EAS Build / Fastlane using environment-driven `app.config.ts`.
- **Database**: AWS RDS PostgreSQL (Multi-AZ) with automated daily snapshots and Point-in-Time Recovery (PITR).
- **Cache & Queues**: AWS ElastiCache Redis.

## Environment Security

- Store all secrets in AWS Secrets Manager / Vercel Encrypted Env / GitHub Actions Secrets.
- Never commit `.env` files to version control.

