/**
 * Enum-like constants. String unions are the single source of truth in
 * application code (import/export compatible; not Prisma enums).
 */

export const Role = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const Gender = {
  MEN: "MEN",
  WOMEN: "WOMEN",
  UNISEX: "UNISEX",
} as const;
export type Gender = (typeof Gender)[keyof typeof Gender];

export const OrderStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
  PROCESSING: "PROCESSING",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
  REFUNDED: "REFUNDED",
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const PaymentStatus = {
  PENDING: "PENDING",
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
  /** Gateway accepted the payment but the order was not claimable (CANCELLED / already processed): manual review required. */
  NEEDS_REVIEW: "NEEDS_REVIEW",
  /** NEEDS_REVIEW payment manually resolved by an admin (e.g. refund handled). */
  RESOLVED: "RESOLVED",
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const DiscountType = {
  PERCENT: "PERCENT",
  FIXED: "FIXED",
} as const;
export type DiscountType = (typeof DiscountType)[keyof typeof DiscountType];
