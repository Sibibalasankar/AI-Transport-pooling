import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type {
  AuthenticatedIdentity,
  IdentityRole,
} from '@farmer-pooling/contracts';

const REQUIRED_ROLES = Symbol('REQUIRED_ROLES');

export const RequireRoles = (...roles: IdentityRole[]) =>
  SetMetadata(REQUIRED_ROLES, roles);

interface IdentityRequest {
  identity?: AuthenticatedIdentity;
}

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<IdentityRole[]>(
      REQUIRED_ROLES,
      [context.getHandler(), context.getClass()],
    );
    if (!roles) {
      return true;
    }

    const request = context.switchToHttp().getRequest<IdentityRequest>();
    if (!request.identity || !roles.includes(request.identity.role)) {
      throw new ForbiddenException(
        'You are not allowed to perform this action',
      );
    }
    return true;
  }
}
