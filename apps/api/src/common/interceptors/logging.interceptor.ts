import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { APP_CONSTANTS } from '@lms/config';
import { AppLoggerService } from '../logger/app-logger.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: AppLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const start = Date.now();
    const requestId = req.headers[APP_CONSTANTS.REQUEST_ID_HEADER] as string | undefined;
    const tenantId = req.headers[APP_CONSTANTS.TENANT_HEADER] as string | undefined;

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - start;
        this.logger.log(
          `${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms` +
            `${tenantId ? ` tenant=${tenantId}` : ''}` +
            `${requestId ? ` reqId=${requestId}` : ''}`,
          'HTTP',
        );
      }),
    );
  }
}

