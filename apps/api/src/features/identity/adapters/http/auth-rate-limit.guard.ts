import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  IDENTITY_RATE_LIMITER,
  type IdentityRateLimiter,
} from '../../application/rate-limit.port';

interface AuthRequest {
  body: unknown;
  ip?: string;
  socket: {
    remoteAddress?: string;
  };
}

const RATE_LIMIT_BY_IDENTITY = Symbol('RATE_LIMIT_BY_IDENTITY');

export const RateLimitByIdentity = () =>
  SetMetadata(RATE_LIMIT_BY_IDENTITY, true);

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY_RATE_LIMITER)
    private readonly rateLimiter: IdentityRateLimiter,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const shouldLimitByIdentity = this.reflector.getAllAndOverride<boolean>(
      RATE_LIMIT_BY_IDENTITY,
      [context.getHandler()],
    );
    const phoneNumber = shouldLimitByIdentity
      ? this.phoneNumberFromBody(request.body)
      : undefined;
    const allowed = await this.rateLimiter.consume({
      ipAddress: request.ip ?? request.socket.remoteAddress ?? 'unknown',
      ...(phoneNumber ? { identity: phoneNumber } : {}),
    });

    if (!allowed) {
      throw new HttpException(
        'Too many authentication attempts. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private phoneNumberFromBody(body: unknown): string | undefined {
    if (
      typeof body === 'object' &&
      body !== null &&
      'phoneNumber' in body &&
      typeof body.phoneNumber === 'string'
    ) {
      return body.phoneNumber;
    }
    return undefined;
  }
}
