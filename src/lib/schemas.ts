import { z } from "zod";
import type { Address } from "viem";

const addressSchema = z.string().transform((s): Address => s as Address);

const paginationMetaSchema = z.object({
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number(),
});

const kycStatusValues = ["not_started", "pending", "approved", "rejected"] as const;

const founderInfoSchema = z.object({
  id: z.string(),
  walletAddress: addressSchema,
  tier: z.number(),
  kycStatus: z.enum(kycStatusValues),
  sprintCompleted: z.boolean(),
  registeredOnChain: z.boolean(),
  sprintMarkedOnChain: z.boolean(),
  tokensPurchased: z.string().nullable(),
  usdcSpent: z.string().nullable(),
  createdAt: z.string(),
});

export const foundersPaginatedSchema = z.object({
  data: z.array(founderInfoSchema),
  meta: paginationMetaSchema,
});

const sprintSessionSchema = z.object({
  id: z.string(),
  sessionDate: z.string(),
  actionHash: z.string(),
  verifiedOnChain: z.boolean(),
  createdAt: z.string(),
});

export const sprintStatusSchema = z.object({
  sessionsCompleted: z.number(),
  distinctDays: z.number(),
  isComplete: z.boolean(),
  canDoSessionToday: z.boolean(),
  markedOnChain: z.boolean(),
  sessions: z.array(sprintSessionSchema),
});

export const kycStatusResponseSchema = z.object({
  walletAddress: z.string(),
  kycStatus: z.enum(kycStatusValues),
  kycCompletedAt: z.string().nullable(),
});

export const kycInitiateResponseSchema = z.object({
  inquiryUrl: z.string(),
  inquiryId: z.string(),
  alreadyApproved: z.boolean(),
});

const orderStatusValues = [
  "pending",
  "processing",
  "paid",
  "minting",
  "minted",
  "failed",
  "refunded",
] as const;

export const orderResponseSchema = z.object({
  id: z.string(),
  tier: z.enum(["elite", "legend"]),
  payment: z.enum(["stripe", "nowpayments"]),
  wallet: z.string(),
  upgradeFrom: z.string().nullable(),
  amountUsd: z.number(),
  status: z.enum(orderStatusValues),
  tokenId: z.number().nullable(),
  txHash: z.string().nullable(),
  externalRef: z.string().nullable(),
  payAddress: z.string().nullable(),
  payAmount: z.string().nullable(),
  payCurrency: z.string().nullable(),
  payExpiresAt: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const supplyResponseSchema = z.object({
  minted: z.number(),
  max: z.number(),
  remaining: z.number(),
  percent: z.number(),
  eliteMinted: z.number(),
  legendMinted: z.number(),
  eliteActive: z.number(),
  eliteAvailable: z.number(),
  totalActive: z.number(),
  totalCap: z.number(),
});

export const mintResponseSchema = z.object({
  orderId: z.string(),
  tokenId: z.number(),
  txHash: z.string(),
  status: z.string(),
});

const tierEnum = z.enum(["elite", "legend"]);

export const stripeIntentSchema = z.object({
  orderId: z.string(),
  clientSecret: z.string(),
  amountUsd: z.number(),
  tier: tierEnum,
});

export const nowPaymentsCurrenciesSchema = z.object({
  currencies: z.array(z.string()),
});

export const nowPaymentsCreateSchema = z.object({
  orderId: z.string(),
  payAddress: z.string(),
  payAmount: z.string(),
  payCurrency: z.string(),
  payExpiresAt: z.number(),
  externalRef: z.string(),
  amountUsd: z.number(),
});

export const nowPaymentsStatusSchema = z.object({
  orderId: z.string(),
  amountUsd: z.number(),
  tier: tierEnum,
  payAddress: z.string().nullable(),
  payAmount: z.string().nullable(),
  payCurrency: z.string().nullable(),
  payExpiresAt: z.number().nullable(),
  externalRef: z.string().nullable(),
});
