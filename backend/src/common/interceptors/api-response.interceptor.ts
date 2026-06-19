import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((body) => {
        if (body instanceof StreamableFile) {
          return body;
        }

        if (this.isEnvelope(body)) {
          return {
            data: body.data,
            meta: body.meta ?? null,
            errors: null
          };
        }

        return {
          data: body,
          meta: null,
          errors: null
        };
      })
    );
  }

  private isEnvelope(body: unknown): body is { data: unknown; meta?: unknown } {
    return Boolean(body && typeof body === 'object' && 'data' in body);
  }
}
