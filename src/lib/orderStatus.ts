/** Order status labels and timeline step mapping (0-6). */

export const ORDER_STATUS_LABELS = {
  PENDING: "در انتظار پرداخت",
  PAID: "پرداخت شده",
  PROCESSING: "در حال پردازش",
  SHIPPED: "ارسال شده",
  DELIVERED: "تحویل شده",
  CANCELLED: "لغو شده",
  REFUNDED: "بازگشت وجه",
} as const;

const STEPS: Record<string, number> = {
  PENDING: 0,
  PAID: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  DELIVERED: 4,
  CANCELLED: 0,
  REFUNDED: 0,
};

export function orderStatusStep(status: string): number {
  return STEPS[status] ?? 0;
}

/**
 * Allowed order status transitions (server-side enforcement).
 * CANCELLED/REFUNDED are terminal; refund is allowed after any paid state.
 */
export const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

/** Whether moving an order from `from` to `to` is a valid transition. */
export function isTransitionAllowed(from: string, to: string): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Statuses whose change must restore reserved stock (exactly once). */
export const STOCK_RELEASING_STATUSES: readonly string[] = ["CANCELLED", "REFUNDED"];

export const ORDER_TIMELINE = [
  { key: "PENDING", label: "ثبت سفارش" },
  { key: "PAID", label: "پرداخت" },
  { key: "PROCESSING", label: "پردازش" },
  { key: "SHIPPED", label: "ارسال" },
  { key: "DELIVERED", label: "تحویل" },
  { key: "DONE", label: "تکمیل" },
] as const;
