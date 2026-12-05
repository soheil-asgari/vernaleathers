-- OTP hardening: failed verification counter + DB-backed rate limiter buckets.
ALTER TABLE "OtpCode" ADD COLUMN "failedAttempts" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);
