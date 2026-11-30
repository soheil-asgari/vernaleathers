"use client";

import { useState } from "react";
import { XCircle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { retryPaymentAction } from "@/app/(store)/payment/actions";

const COMMON_REASONS = [
  "کارت خود را در صفحه بانک لغو کرده‌اید یا از انجام پرداخت صرف‌نظر کرده‌اید",
  "موجودی کارت کافی نبوده است",
  "اطلاعات کارت اشتباه وارد شده است",
  "مشکل موقت در سامانه بانکی رخ داده است",
];

interface Props {
  orderNumber?: string;
  reason?: string;
}

export function PaymentFailedClient({ orderNumber, reason }: Props) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const retry = async () => {
    if (!orderNumber) return;
    setRetrying(true);
    setRetryError(null);
    const res = await retryPaymentAction(orderNumber);
    if (res.ok && res.redirectUrl) {
      window.location.href = res.redirectUrl;
      return;
    }
    setRetrying(false);
    setRetryError(res.error ?? "تلاش مجدد ناموفق بود.");
  };

  return (
    <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-red-900/50 bg-surface p-8 text-center">
      <XCircle size={64} className="mx-auto text-red-500" aria-hidden />
      <h1 className="mt-4 font-display text-2xl text-foreground">پرداخت ناموفق بود</h1>
      <p className="mt-3 text-muted">
        {reason ?? "تراکنش پرداخت به پایان نرسید."} مبلغی از حساب شما کسر نشده است.
      </p>

      {orderNumber && (
        <p className="mt-2 text-sm text-muted">
          شماره سفارش: <span dir="ltr" className="text-foreground">{orderNumber}</span>
        </p>
      )}

      <details className="mt-6 text-right text-sm text-muted">
        <summary className="cursor-pointer text-foreground">دلایل رایج ناموفق بودن پرداخت</summary>
        <ul className="mt-2 list-disc space-y-1 pr-5">
          {COMMON_REASONS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>

      {retryError && <p className="mt-4 text-sm text-red-500">{retryError}</p>}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {orderNumber && (
          <Button variant="primary" onClick={retry} disabled={retrying}>
            <span className="flex items-center gap-2">
              <RotateCcw size={16} aria-hidden />
              {retrying ? "در حال اتصال به درگاه…" : "تلاش مجدد پرداخت"}
            </span>
          </Button>
        )}
        <Link href="/cart">
          <Button variant="outline">بازگشت به سبد خرید</Button>
        </Link>
        <Link href="/products">
          <Button variant="ghost">ادامه خرید</Button>
        </Link>
      </div>
    </div>
  );
}
