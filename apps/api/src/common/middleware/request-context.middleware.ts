import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { APP_CONSTANTS } from '@lms/config';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const existingReqId = req.headers[APP_CONSTANTS.REQUEST_ID_HEADER];
    const requestId =
      typeof existingReqId === 'string' && existingReqId.length > 0
        ? existingReqId
        : randomUUID();

    req.headers[APP_CONSTANTS.REQUEST_ID_HEADER] = requestId;
    res.setHeader(APP_CONSTANTS.REQUEST_ID_HEADER, requestId);

    next();
  }
}

