import { Controller, Get, HttpCode, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthCheckResult } from '@lms/types';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Full system health check (API + Database)' })
  @ApiResponse({ status: 200, description: 'Service health report' })
  async getHealth(): Promise<HealthCheckResult> {
    const dbCheck = await this.prisma.checkHealth();

    return {
      status: dbCheck.status === 'up' ? 'ok' : 'degraded',
      service: 'lms-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks: {
        database: dbCheck,
      },
    };
  }

  @Get('live')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kubernetes liveness probe' })
  @ApiResponse({ status: 200, description: 'API process is alive' })
  getLiveness(): { status: string; timestamp: string } {
    return {
      status: 'alive',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Kubernetes readiness probe (verifies PostgreSQL connectivity)' })
  @ApiResponse({ status: 200, description: 'Service is ready to accept traffic' })
  @ApiResponse({ status: 503, description: 'Database is not ready' })
  async getReadiness(): Promise<{ status: string; database: { status: string; latencyMs?: number } }> {
    const dbCheck = await this.prisma.checkHealth();
    if (dbCheck.status !== 'up') {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        database: dbCheck,
      });
    }

    return {
      status: 'ready',
      database: dbCheck,
    };
  }
}

