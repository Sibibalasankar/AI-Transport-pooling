import {
  readSession,
  signIn,
  signOut,
} from '@/features/identity/server/session';

export const runtime = 'nodejs';

export function GET(): Promise<Response> {
  return readSession();
}

export function POST(request: Request): Promise<Response> {
  return signIn(request);
}

export function DELETE(): Promise<Response> {
  return signOut();
}
