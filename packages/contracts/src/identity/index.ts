import { z } from 'zod';

const PhoneNumberSchema = z
  .string()
  .regex(
    /^\+[1-9]\d{7,14}$/,
    'Use an international phone number in E.164 format',
  );

const PasswordSchema = z.string().min(12).max(128);
const DisplayNameSchema = z.string().trim().min(1).max(120);

export const IdentityRoleSchema = z.enum([
  'farmer',
  'driver',
  'transport_provider',
  'support_operator',
  'admin',
  'super_admin',
]);

export const PublicRegistrationRoleSchema = z.enum([
  'farmer',
  'driver',
  'transport_provider',
]);

export const VerificationStatusSchema = z.enum([
  'pending',
  'in_review',
  'verified',
  'rejected',
]);

export const AccountStatusSchema = z.enum([
  'active',
  'suspended',
  'deactivated',
]);

export const AccountStatusChangeRequestSchema = z.strictObject({
  status: AccountStatusSchema,
});

export const RegistrationRequestSchema = z.discriminatedUnion('role', [
  z.strictObject({
    role: z.literal('farmer'),
    phoneNumber: PhoneNumberSchema,
    password: PasswordSchema,
    displayName: DisplayNameSchema,
  }),
  z.strictObject({
    role: z.literal('driver'),
    phoneNumber: PhoneNumberSchema,
    password: PasswordSchema,
    displayName: DisplayNameSchema,
  }),
  z.strictObject({
    role: z.literal('transport_provider'),
    phoneNumber: PhoneNumberSchema,
    password: PasswordSchema,
    businessName: DisplayNameSchema,
  }),
]);

export const RegistrationAcceptedSchema = z.strictObject({
  status: z.literal('accepted'),
});

export const LoginRequestSchema = z.strictObject({
  phoneNumber: PhoneNumberSchema,
  password: PasswordSchema,
});

export const RefreshSessionRequestSchema = z.strictObject({
  refreshToken: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/, 'Invalid refresh token'),
});

export const AuthenticatedIdentitySchema = z.strictObject({
  id: z.uuid(),
  role: IdentityRoleSchema,
  accountStatus: AccountStatusSchema,
  phoneNumber: PhoneNumberSchema,
  phoneVerified: z.boolean(),
});

export const TokenPairSchema = z.strictObject({
  accessToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  tokenType: z.literal('Bearer'),
  accessTokenExpiresIn: z.number().int().positive(),
  refreshTokenExpiresIn: z.number().int().positive(),
  identity: AuthenticatedIdentitySchema,
});

export const IdentitySessionSummarySchema = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  isCurrent: z.boolean(),
});

export const IdentitySessionsResponseSchema = z.strictObject({
  sessions: z.array(IdentitySessionSummarySchema),
});

export const SessionRevokedResponseSchema = z.strictObject({
  status: z.literal('revoked'),
});

export const SessionsRevokedResponseSchema = z.strictObject({
  status: z.literal('revoked'),
  revokedCount: z.number().int().nonnegative(),
});

export const VerificationReviewRequestSchema = z.strictObject({
  status: VerificationStatusSchema,
});

export const VerificationReviewResponseSchema = z.strictObject({
  previousStatus: VerificationStatusSchema,
  status: VerificationStatusSchema,
});

export const LogoutResponseSchema = z.strictObject({
  status: z.literal('ok'),
});

export const ProfileUpdateRequestSchema = z.discriminatedUnion('role', [
  z.strictObject({
    role: z.literal('farmer'),
    displayName: DisplayNameSchema,
    preferredLanguage: z.enum(['en', 'ta']),
  }),
  z.strictObject({
    role: z.literal('driver'),
    displayName: DisplayNameSchema,
  }),
  z.strictObject({
    role: z.literal('transport_provider'),
    businessName: DisplayNameSchema,
  }),
]);

export const ProfileResponseSchema = z.discriminatedUnion('role', [
  z.strictObject({
    id: z.uuid(),
    role: z.literal('farmer'),
    phoneNumber: PhoneNumberSchema,
    phoneVerified: z.boolean(),
    displayName: DisplayNameSchema,
    preferredLanguage: z.string(),
    accountStatus: AccountStatusSchema,
    createdAt: z.iso.datetime(),
  }),
  z.strictObject({
    id: z.uuid(),
    role: z.literal('driver'),
    phoneNumber: PhoneNumberSchema,
    phoneVerified: z.boolean(),
    displayName: DisplayNameSchema,
    verificationStatus: VerificationStatusSchema,
    accountStatus: AccountStatusSchema,
    createdAt: z.iso.datetime(),
  }),
  z.strictObject({
    id: z.uuid(),
    role: z.literal('transport_provider'),
    phoneNumber: PhoneNumberSchema,
    phoneVerified: z.boolean(),
    businessName: DisplayNameSchema,
    verificationStatus: VerificationStatusSchema,
    accountStatus: AccountStatusSchema,
    createdAt: z.iso.datetime(),
  }),
  z.strictObject({
    id: z.uuid(),
    role: z.enum(['support_operator', 'admin', 'super_admin']),
    phoneNumber: PhoneNumberSchema,
    phoneVerified: z.boolean(),
    accountStatus: AccountStatusSchema,
    createdAt: z.iso.datetime(),
  }),
]);

export type IdentityRole = z.infer<typeof IdentityRoleSchema>;
export type PublicRegistrationRole = z.infer<
  typeof PublicRegistrationRoleSchema
>;
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type AccountStatus = z.infer<typeof AccountStatusSchema>;
export type RegistrationRequest = z.infer<typeof RegistrationRequestSchema>;
export type RegistrationAccepted = z.infer<typeof RegistrationAcceptedSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthenticatedIdentity = z.infer<typeof AuthenticatedIdentitySchema>;
export type TokenPair = z.infer<typeof TokenPairSchema>;
export type IdentitySessionSummary = z.infer<
  typeof IdentitySessionSummarySchema
>;
export type IdentitySessionsResponse = z.infer<
  typeof IdentitySessionsResponseSchema
>;
export type ProfileResponse = z.infer<typeof ProfileResponseSchema>;
export type ProfileUpdateRequest = z.infer<typeof ProfileUpdateRequestSchema>;
export type VerificationReviewResponse = z.infer<
  typeof VerificationReviewResponseSchema
>;
