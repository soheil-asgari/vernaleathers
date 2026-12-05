-- Add dedicated gateway refId column on Order (previously stored in trackingCode).
ALTER TABLE "Order" ADD COLUMN "gatewayRefId" TEXT;

-- Backfill: existing orders used trackingCode to store the ZarinPal ref id
-- while status was PAID (shipping tracking codes are only set later, on SHIPPED).
UPDATE "Order"
SET "gatewayRefId" = "trackingCode"
WHERE "trackingCode" IS NOT NULL
  AND "status" IN ('PAID', 'SHIPPED', 'DELIVERED', 'REFUNDED')
  AND "trackingCode" ~ '^[0-9]+$';

-- Clear trackingCode where it held a payment ref id, not a shipping code.
UPDATE "Order"
SET "trackingCode" = NULL
WHERE "trackingCode" IS NOT NULL
  AND "gatewayRefId" = "trackingCode";
