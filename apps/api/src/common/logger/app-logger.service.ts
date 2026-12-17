import { ConsoleLogger, Injectable, LogLevel } from '@nestjs/common';

@Injectable()
export class AppLoggerService extends ConsoleLogger {
  private readonly isProduction = process.env.NODE_ENV === 'production';

  protected formatPid(pid: number): string {
    return this.isProduction ? '' : `[PID ${pid}] `;
  }

  override log(message: unknown, context?: string): void {
    if (this.isProduction) {
      this.writeJson('info', message, context);
      return;
    }
    super.log(message, context);
  }

  override error(message: unknown, stackOrContext?: string, context?: string): void {
    if (this.isProduction) {
      this.writeJson('error', message, context ?? stackOrContext, stackOrContext);
      return;
    }
    super.error(message, stackOrContext, context);
  }

  override warn(message: unknown, context?: string): void {
    if (this.isProduction) {
      this.writeJson('warn', message, context);
      return;
    }
    super.warn(message, context);
  }

  override debug(message: unknown, context?: string): void {
    if (this.isProduction) {
      this.writeJson('debug', message, context);
      return;
    }
    super.debug(message, context);
  }

  private writeJson(
    level: LogLevel | 'info',
    message: unknown,
    context?: string,
    stack?: string,
  ): void {
    const payload = {
      timestamp: new Date().toISOString(),
      level,
      context: context ?? 'Application',
      message: typeof message === 'string' ? message : JSON.stringify(message),
      ...(stack ? { stack } : {}),
    };
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  }
}

