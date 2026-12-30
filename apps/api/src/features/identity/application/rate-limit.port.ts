export const IDENTITY_RATE_LIMITER = Symbol('IDENTITY_RATE_LIMITER');

export interface IdentityRateLimiter {
  consume(input: { ipAddress: string; identity?: string }): Promise<boolean>;
}
