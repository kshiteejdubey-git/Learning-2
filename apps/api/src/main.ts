import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { APP_CONSTANTS } from '@lms/config';
import { AppModule } from './app.module';
import { AppLoggerService } from './common/logger/app-logger.service';

async function bootstrap(): Promise<void> {
  const logger = new AppLoggerService();
  const app = await NestFactory.create(AppModule, {
    logger,
    bufferLogs: true,
  });

  app.useLogger(logger);
  app.use(cookieParser());

  const configService = app.get(ConfigService);
  const port = configService.get<number>('API_PORT', APP_CONSTANTS.API_DEFAULT_PORT);
  const apiPrefix = configService.get<string>('API_PREFIX', APP_CONSTANTS.API_DEFAULT_PREFIX);
  const corsOriginsRaw = configService.get<string>('CORS_ORIGINS', 'http://localhost:3000');
  const corsOrigins = corsOriginsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix(apiPrefix);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      APP_CONSTANTS.TENANT_HEADER,
      APP_CONSTANTS.REQUEST_ID_HEADER,
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('LMS SaaS Platform API')
    .setDescription('Multi-Tenant LMS SaaS & White-Label Platform API Documentation')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: APP_CONSTANTS.TENANT_HEADER,
        description: 'Tenant identifier (slug or UUID)',
      },
      'tenant-id',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(port);
  logger.log(`API running on http://localhost:${port}/${apiPrefix}`, 'Bootstrap');
  logger.log(`Swagger docs available at http://localhost:${port}/docs`, 'Bootstrap');
}

void bootstrap();

