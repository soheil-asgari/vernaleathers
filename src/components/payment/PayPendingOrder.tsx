"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { startPaymentAction } from "@/app/(store)/payment/actions";

/** "Pay now" button for a PENDING order — redirects to the ZarinPal gateway. */
export function PayPendingOrder({ orderNumber }: { orderNumber: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    setLoading(true);
    setError(null);
    const res = await startPaymentAction(orderNumber);
    if (res.ok && res.redirectUrl) {
      window.location.href = res.redirectUrl;
      return;
    }
    setLoading(false);
    setError(res.error ?? "خطا در اتصال به درگاه پرداخت");
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <Button variant="primary" onClick={pay} disabled={loading}>
        <span className="flex items-center gap-2">
          <CreditCard size={16} aria-hidden />
          {loading ? "در حال اتصال به درگاه…" : "پرداخت آنلاین"}
        </span>
      </Button>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
