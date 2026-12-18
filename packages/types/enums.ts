/**
 * Runtime enum-compatible constants shared by client and server packages.
 * Keep values aligned with packages/db/prisma/schema.prisma.
 * This file intentionally has no Prisma/database dependency.
 */
export const AimStatus = {
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
} as const;
export type AimStatus = (typeof AimStatus)[keyof typeof AimStatus];

export const TaskStatus = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  PROOF_PENDING: "PROOF_PENDING",
  VERIFICATION_PENDING: "VERIFICATION_PENDING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const VerificationStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;
export type VerificationStatus =
  (typeof VerificationStatus)[keyof typeof VerificationStatus];

export const FocusSessionStatus = {
  ACTIVE: "ACTIVE",
  PAUSED: "PAUSED",
  COMPLETED: "COMPLETED",
} as const;
export type FocusSessionStatus =
  (typeof FocusSessionStatus)[keyof typeof FocusSessionStatus];

export const VerifierType = {
  HUMAN: "HUMAN",
  AI: "AI",
  GITHUB: "GITHUB",
  GMAIL: "GMAIL",
  VIDEO_ANALYSIS: "VIDEO_ANALYSIS",
} as const;
export type VerifierType = (typeof VerifierType)[keyof typeof VerifierType];
