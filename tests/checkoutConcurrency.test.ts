import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Concurrency test: two simultaneous purchases of the last item in stock.
 * The stock decrement is a conditional updateMany (stock >= quantity) inside a
 * single transaction, so exactly one of the two orders must succeed and the
 * other must fail with the Persian "موجودی کافی نیست" message.
 */

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getUserCart: vi.fn(),
  transaction: vi.fn(),
  updateMany: vi.fn(),
  orderCreate: vi.fn(),
  addressFindFirst: vi.fn(async () => ({
    id: "addr1",
    fullName: "علی رضایی",
    phone: "09120000000",
    province: "تهران",
    city: "تهران",
    postalCode: "1234567890",
    addressLine: "خیابان ولیعصر",
  })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    address: { findFirst: mocks.addressFindFirst },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
  getUserCart: mocks.getUserCart,
}));
vi.mock("@/lib/cart", () => ({
  getCartWithProducts: vi.fn(async () => [
    {
      id: "cartItem1",
      productId: "p1",
      variantId: "v1",
      name: "کیف چرم دست‌دوز",
      slug: "leather-bag",
      sku: "SKU-1",
      price: 1_250_000,
      quantity: 1,
      stock: 1,
      inStock: true,
      image: null,
      color: "مشکی",
    },
  ]),
}));
vi.mock("@/lib/settings", () => ({
  getSettings: vi.fn(async () => ({
    freeShippingThreshold: 5_000_000,
    shippingStandard: 60_000,
    shippingExpress: 120_000,
  })),
}));

import { placeOrderAction } from "@/app/(store)/checkout/actions";

/**
 * Simulates the DB: a single unit of stock. Each transaction's conditional
 * decrement (updateMany where stock >= qty) succeeds only for the first one
 * that runs; the second finds count === 0 and the transaction callback throws,
 * rolling back the transaction (no order created).
 */
function simulateSingleUnitStock() {
  let stock = 1;

  mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
    const tx = {
      productVariant: {
        updateMany: async ({ where }: { where: { stock: { gte: number } } }) => {
          // emulate the atomic conditional UPDATE ... WHERE stock >= n
          if (stock >= where.stock.gte) {
            stock -= where.stock.gte;
            return { count: 1 };
          }
          return { count: 0 };
        },
      },
      order: { create: mocks.orderCreate },
    };
    return fn(tx);
  });

  mocks.orderCreate.mockImplementation(async () => ({
    orderNumber: "VRN-TEST",
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: "u1" });
  mocks.getUserCart.mockResolvedValue({ id: "cart1" });
});

describe("placeOrderAction concurrency: two purchases of the last item", () => {
  it("lets exactly one order succeed and fails the other with موجودی کافی نیست", async () => {
    simulateSingleUnitStock();

    const [first, second] = await Promise.all([
      placeOrderAction({ addressId: "addr1", shipping: "STANDARD" }),
      placeOrderAction({ addressId: "addr1", shipping: "STANDARD" }),
    ]);

    const succeeded = [first, second].filter((r) => r.ok);
    const failed = [first, second].filter((r) => !r.ok);

    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].error).toBe("موجودی کافی نیست");
    expect(succeeded[0].orderNumber).toMatch(/^VRN-/);
  });

  it("creates no order when the conditional decrement fails", async () => {
    simulateSingleUnitStock();

    await Promise.all([
      placeOrderAction({ addressId: "addr1", shipping: "STANDARD" }),
      placeOrderAction({ addressId: "addr1", shipping: "STANDARD" }),
    ]);

    // order.create is called once inside the winning transaction only
    expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
  });
});
