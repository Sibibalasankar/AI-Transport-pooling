import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationService } from '../../application/authentication.service';
import type { AuthenticatedRequest } from './authenticated-request';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(AuthenticationService)
    private readonly authentication: AuthenticationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match =
      typeof authorization === 'string'
        ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)
        : null;

    if (!match?.[1]) {
      throw new UnauthorizedException('Authentication is required');
    }

    request.identity = await this.authentication.authenticate(match[1]);
    request.accessToken = match[1];
    return true;
  }
}
