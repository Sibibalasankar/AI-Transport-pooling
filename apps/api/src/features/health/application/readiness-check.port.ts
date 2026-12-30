export const READINESS_CHECKS = Symbol('READINESS_CHECKS');

export interface ReadinessCheckPort {
  check(): Promise<void>;
}
