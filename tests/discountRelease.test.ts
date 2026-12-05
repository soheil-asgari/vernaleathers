import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Discount release tests: when an order with a discount code is cancelled
 * (admin cancel or automatic release of expired unpaid orders), the code's
 * usedCount must be decremented exactly once, inside the same transaction as
 * the cancellation and stock restoration. Idempotent: only a successful
 * PENDING → CANCELLED claim decrements; an already-cancelled order never does.
 */

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  orderFindMany: vi.fn(),
  requireAdmin: vi.fn(),
  orderFindUnique: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    order: { findMany: mocks.orderFindMany, findUnique: mocks.orderFindUnique },
  },
}));
vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(async () => ({ id: "admin1" })),
}));
vi.mock("@/lib/admin", () => ({
  requireAdmin: mocks.requireAdmin,
  audit: mocks.audit,
}));
vi.mock("@/lib/orderStatus", () => ({
  ORDER_STATUS_LABELS: { PENDING: "در انتظار پرداخت", CANCELLED: "لغو شده", REFUNDED: "بازگشت وجه" },
  isTransitionAllowed: (from: string, to: string) => from === "PENDING" && to === "CANCELLED",
  STOCK_RELEASING_STATUSES: ["CANCELLED", "REFUNDED"],
}));
vi.mock("@/lib/sms", () => ({ sendPlainSms: vi.fn(async () => true) }));
vi.mock("@/lib/notifications", () => ({
  sendOrderApproved: vi.fn(),
  sendOrderPreparing: vi.fn(),
  sendShippedTehran: vi.fn(),
  sendShippedPost: vi.fn(),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/jalali", () => ({ formatJalaliDateTime: () => "" }));
vi.mock("@/lib/toFa", () => ({ toFa: (n: unknown) => String(n) }));

import { releaseExpiredOrders } from "@/lib/payments";
import { updateOrderStatusAction } from "@/app/(admin)/admin/orders/actions";

/** Shared in-memory discount code state. */
function makeDiscountState(initial: number) {
  const state = { usedCount: initial };
  return {
    state,
    decrement: () => {
      if (state.usedCount > 0) state.usedCount -= 1;
      return { count: 1 };
    },
  };
}

/** Build a tx with an order.updateMany conditional claim + discount model. */
function makeTx(opts: {
  discount: ReturnType<typeof makeDiscountState> | null;
  discountCode: string | null;
}) {
  return {
    order: {
      updateMany: async ({ where }: { where: { status: string } }) =>
        where.status === "PENDING" ? { count: 1 } : { count: 0 },
    },
    productVariant: {
      findUnique: vi.fn(async () => ({ id: "v1" })),
      update: vi.fn(async () => ({})),
    },
    stockAdjustment: { create: vi.fn(async () => ({})) },
    discountCode: {
      updateMany: async () => (opts.discount ? opts.discount.decrement() : { count: 0 }),
    },
    orderEvent: { create: vi.fn(async () => ({})) },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("releaseExpiredOrders: discount use released on automatic cancellation", () => {
  it("decrements usedCount once for an expired PENDING order with a discount code", async () => {
    const discount = makeDiscountState(3);
    mocks.orderFindMany.mockResolvedValue([
      {
        id: "o1",
        orderNumber: "VRN-A",
        discountCode: "SAVE10",
        items: [{ variantId: "v1", quantity: 1 }],
      },
    ]);
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(makeTx({ discount, discountCode: "SAVE10" }))
    );

    const res = await releaseExpiredOrders();

    expect(res.released).toBe(1);
    expect(discount.state.usedCount).toBe(2); // 3 → 2, exactly once
  });

  it("does not touch the discount code when the order has no code", async () => {
    const discount = makeDiscountState(1);
    mocks.orderFindMany.mockResolvedValue([
      {
        id: "o2",
        orderNumber: "VRN-B",
        discountCode: null,
        items: [{ variantId: "v1", quantity: 2 }],
      },
    ]);
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(makeTx({ discount, discountCode: null }))
    );

    const res = await releaseExpiredOrders();

    expect(res.released).toBe(1);
    expect(discount.state.usedCount).toBe(1); // untouched
  });

  it("is idempotent: a non-PENDING order is never claimed and never decrements", async () => {
    const discount = makeDiscountState(1);
    mocks.orderFindMany.mockResolvedValue([
      {
        id: "o3",
        orderNumber: "VRN-C",
        discountCode: "SAVE10",
        items: [],
      },
    ]);
    // Order already cancelled: conditional claim returns count 0.
    const tx = {
      ...makeTx({ discount, discountCode: "SAVE10" }),
      order: {
        updateMany: async () => ({ count: 0 }), // claim fails — already cancelled
      },
    };
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(tx));

    const res = await releaseExpiredOrders();

    expect(res.released).toBe(0);
    expect(discount.state.usedCount).toBe(1); // untouched
  });
});

describe("updateOrderStatusAction: admin cancel releases discount use", () => {
  it("decrements usedCount once when cancelling a PENDING order with a code", async () => {
    const discount = makeDiscountState(2);
    mocks.requireAdmin.mockResolvedValue({ id: "admin1", name: "Admin", role: "ADMIN" });
    mocks.orderFindUnique.mockResolvedValue({
      id: "o1",
      orderNumber: "VRN-A",
      status: "PENDING",
      discountCode: "SAVE10",
      user: { phone: "09120000000" },
      items: [{ variantId: "v1", quantity: 1 }],
      trackingCode: null,
    });
    mocks.audit.mockResolvedValue(undefined);
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(makeTx({ discount, discountCode: "SAVE10" }))
    );

    const res = await updateOrderStatusAction("o1", "CANCELLED", { sendSms: false });

    expect(res.ok).toBe(true);
    expect(discount.state.usedCount).toBe(1); // 2 → 1, exactly once
  });

  it("does not decrement when the order has no discount code", async () => {
    const discount = makeDiscountState(1);
    mocks.requireAdmin.mockResolvedValue({ id: "admin1", name: "Admin", role: "ADMIN" });
    mocks.orderFindUnique.mockResolvedValue({
      id: "o2",
      orderNumber: "VRN-B",
      status: "PENDING",
      discountCode: null,
      user: { phone: "09120000000" },
      items: [{ variantId: "v1", quantity: 1 }],
      trackingCode: null,
    });
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(makeTx({ discount, discountCode: null }))
    );

    const res = await updateOrderStatusAction("o2", "CANCELLED", { sendSms: false });

    expect(res.ok).toBe(true);
    expect(discount.state.usedCount).toBe(1); // untouched
  });
});
