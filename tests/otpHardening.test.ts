import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => {
  const otpRows: Record<string, { id: string; phone: string; failedAttempts: number; usedAt: Date | null }> = {};
  const buckets: Record<string, { count: number; windowStart: Date }> = {};
  const smsLogs: { event: string; paramsJson: string | null }[] = [];
  const resets = () => {
    for (const k of Object.keys(otpRows)) delete otpRows[k];
    for (const k of Object.keys(buckets)) delete buckets[k];
    smsLogs.length = 0;
  };
  return { otpRows, buckets, smsLogs, resets };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    otpCode: {
      deleteMany: vi.fn(async ({ where }: { where: { phone: string } }) => {
        let n = 0;
        for (const [id, r] of Object.entries(state.otpRows)) {
          if (r.phone === where.phone && r.usedAt === null) {
            delete state.otpRows[id];
            n++;
          }
        }
        return { count: n };
      }),
      create: vi.fn(async ({ data }: { data: { phone: string } }) => {
        const row = { id: `c-${data.phone}-${Date.now()}`, phone: data.phone, failedAttempts: 0, usedAt: null };
        state.otpRows[row.id] = row;
        return row;
      }),
      findFirst: vi.fn(async ({ where }: { where: { phone: string } }) =>
        Object.values(state.otpRows).find(
          (r) => r.phone === where.phone && r.usedAt === null
        ) ?? null
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; failedAttempts: { lt: number } };
          data: { failedAttempts: { increment: number } };
        }) => {
          const row = Object.values(state.otpRows).find(
            (r) => r.id === where.id && r.failedAttempts < where.failedAttempts.lt
          );
          if (!row) return { count: 0 };
          row.failedAttempts += data.failedAttempts.increment;
          return { count: 1 };
        }
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { usedAt: Date } }) => {
        const row = state.otpRows[where.id];
        if (row) row.usedAt = data.usedAt;
        return row;
      }),
    },
    rateLimitBucket: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => state.buckets[where.key] ?? null),
      upsert: vi.fn(
        async ({ where, create }: { where: { key: string }; create: { count: number; windowStart: Date } }) => {
          state.buckets[where.key] = { ...create };
          return state.buckets[where.key];
        }
      ),
      update: vi.fn(
        async ({ where, data }: { where: { key: string }; data: { count: { increment: number } } }) => {
          state.buckets[where.key].count += data.count.increment;
          return state.buckets[where.key];
        }
      ),
    },
    smsLog: {
      create: vi.fn(async ({ data }: { data: { event: string; paramsJson: string | null } }) => {
        state.smsLogs.push({ event: data.event, paramsJson: data.paramsJson });
        return data;
      }),
    },
    user: {
      findUnique: vi.fn(async () => ({ id: "u1" })),
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/notifications", () => ({
  sendLoginOtp: vi.fn(async () => true),
  sendRegisterOtp: vi.fn(async () => true),
}));
vi.mock("@/lib/env", () => ({ getEnv: () => ({}) }));

import { requestOtp, verifyOtp } from "@/lib/auth";
import { hitRateLimit, OTP_MAX_SENDS_PER_PHONE, OTP_MAX_ATTEMPTS_PER_CODE } from "@/lib/rateLimit";
import { sendTemplatedSms } from "@/lib/sms";

beforeEach(() => {
  state.resets();
  vi.clearAllMocks();
});

describe("OTP hardening", () => {
  it("invalidates the pending code after 5 failed verification attempts", async () => {
    state.otpRows["c1"] = { id: "c1", phone: "09120000000", failedAttempts: 0, usedAt: null };
    // One extra attempt past the limit triggers the invalidation claim.
    for (let i = 0; i <= OTP_MAX_ATTEMPTS_PER_CODE; i++) {
      await verifyOtp("09120000000", "000000");
    }
    expect(state.otpRows["c1"].failedAttempts).toBe(OTP_MAX_ATTEMPTS_PER_CODE);
    // Code invalidated → marked used; a 6th wrong attempt finds nothing to count.
    expect(state.otpRows["c1"].usedAt).not.toBeNull();
  });

  it("rate-limits OTP sends per phone in the DB after the max", async () => {
    for (let i = 0; i < OTP_MAX_SENDS_PER_PHONE; i++) {
      expect((await requestOtp("09120000000", "1.1.1.1")).ok).toBe(true);
    }
    const blocked = await requestOtp("09120000000", "1.1.1.1");
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain("تعداد درخواست کد");
  });

  it("rate-limits sends per IP across different phones", async () => {
    for (let i = 0; i < 10; i++) {
      await requestOtp(`0912000000${i}`.slice(0, 11), "2.2.2.2");
    }
    const blocked = await requestOtp("09350000000", "2.2.2.2");
    expect(blocked.ok).toBe(false);
  });

  it("rate-limits failed verifications per phone in the DB", async () => {
    state.otpRows["c1"] = { id: "c1", phone: "09120000000", failedAttempts: 0, usedAt: null };
    // 8 failures = OTP_MAX_VERIFY_FAILURES_PER_PHONE; then the limiter blocks.
    for (let i = 0; i < 8; i++) {
      await verifyOtp("09120000000", "000000");
    }
    const blocked = await verifyOtp("09120000000", "000000");
    expect(blocked.error).toContain("تعداد تلاش‌های ناموفق");
  });

  it("never stores the OTP code in SmsLog.paramsJson", async () => {
    await sendTemplatedSms("LOGIN_OTP", "09120000000", "123", { CODE: "123456" });
    const log = state.smsLogs.find((l) => l.event === "LOGIN_OTP")!;
    expect(log.paramsJson).not.toContain("123456");
    expect(JSON.parse(log.paramsJson!).CODE).toBe("[REDACTED]");
  });

  it("hitRateLimit counts hits inside the window and blocks beyond max", async () => {
    for (let i = 0; i < 3; i++) {
      expect(await hitRateLimit("otp:send:phone:x", 3)).toBe(false);
    }
    expect(await hitRateLimit("otp:send:phone:x", 3)).toBe(true);
  });
});
