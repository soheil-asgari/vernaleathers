"use client";

import { useState, useTransition } from "react";
import { markReviewRefundHandledAction } from "../actions";

/** Records that the manual refund for a NEEDS_REVIEW payment has been handled. */
export function ReviewRefundButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const handleClick = () => {
    startTransition(async () => {
      const res = await markReviewRefundHandledAction(orderId);
      setMessage(res.ok ? "بازگشت وجه با موفقیت ثبت شد." : res.error ?? "خطا در ثبت بازگشت وجه.");
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold/10 disabled:opacity-50"
        aria-label="ثبت بازگشت وجه انجام‌شده"
      >
        {pending ? "در حال ثبت…" : "بازگشت وجه انجام شد"}
      </button>
      {message && <span className="text-xs text-muted" role="status">{message}</span>}
    </div>
  );
}
