"use client";

import { useState, useTransition } from "react";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import {
  updateOrderStatusAction,
  setTrackingCodeAction,
  markRefundedAction,
} from "@/app/(admin)/admin/orders/actions";
import { toast } from "@/components/ui/Toast";

/** Status change (with note + SMS toggle), tracking code entry, refund marker. */
export function OrderControls({
  orderId,
  status,
  trackingCode,
  canRefund,
}: {
  orderId: string;
  status: string;
  trackingCode: string | null;
  canRefund: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [sendSms, setSendSms] = useState(true);
  const [tracking, setTracking] = useState(trackingCode ?? "");
  const [isTehran, setIsTehran] = useState(false);
  const [courierPhone, setCourierPhone] = useState("");

  const changeStatus = (newStatus: string) => {
    if (newStatus === status) return;
    if (newStatus === "SHIPPED" && !isTehran && !tracking.trim()) {
      toast.error("برای ارسال به شهرستان ابتدا کد رهگیری پست را وارد کنید");
      return;
    }
    if (newStatus === "SHIPPED" && isTehran && !/^09\d{9}$/.test(courierPhone.trim())) {
      toast.error("شماره تماس پیک (۰۹...) را وارد کنید");
      return;
    }
    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, newStatus, {
        note: note.trim() || undefined,
        sendSms,
        ship:
          newStatus === "SHIPPED"
            ? {
                isTehran,
                courierPhone: courierPhone.trim() || undefined,
                trackingCode: tracking.trim() || undefined,
              }
            : undefined,
      });
      if (!res.ok) toast.error(res.error ?? "خطا در تغییر وضعیت");
      else {
        toast.success("وضعیت سفارش به‌روزرسانی شد");
        setNote("");
      }
    });
  };

  const saveTracking = () => {
    startTransition(async () => {
      const res = await setTrackingCodeAction(orderId, tracking);
      if (!res.ok) toast.error(res.error ?? "خطا در ذخیره کد رهگیری");
      else toast.success("کد رهگیری ذخیره شد");
    });
  };

  const refund = () => {
    startTransition(async () => {
      const res = await markRefundedAction(orderId, note.trim() || undefined);
      if (!res.ok) toast.error(res.error ?? "خطا در ثبت بازگشت وجه");
      else toast.success("سفارش به عنوان بازگشت وجه ثبت شد");
    });
  };

  const field =
    "h-10 rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";

  return (
    <div className="grid gap-6 lg:grid-cols-2 print:hidden">
      <section className="space-y-3 rounded-xl border border-elevated bg-surface p-4" aria-label="تغییر وضعیت">
        <h2 className="text-sm font-bold text-foreground">تغییر وضعیت سفارش</h2>
        <label className="block text-xs text-muted" htmlFor="status-select">وضعیت جدید</label>
        <select
          id="status-select"
          value={status}
          onChange={(e) => changeStatus(e.target.value)}
          disabled={pending}
          className={`${field} w-full`}
        >
          {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        {status !== "SHIPPED" && (
          <details className="rounded-lg border border-elevated p-3 text-sm">
            <summary className="cursor-pointer text-foreground">جزئیات ارسال (برای وضعیت «ارسال شده»)</summary>
            <div className="mt-3 space-y-3">
              <label className="flex items-center gap-2 text-foreground">
                <input
                  type="checkbox"
                  checked={isTehran}
                  onChange={(e) => setIsTehran(e.target.checked)}
                  className="accent-[#C9A24B]"
                />
                مقصد تهران است (ارسال با پیک)
              </label>
              {isTehran ? (
                <>
                  <label className="block text-xs text-muted" htmlFor="courier-phone">شماره تماس پیک</label>
                  <input
                    id="courier-phone"
                    value={courierPhone}
                    onChange={(e) => setCourierPhone(e.target.value)}
                    dir="ltr"
                    className={`${field} w-full`}
                    placeholder="09xxxxxxxxx"
                    aria-label="شماره تماس پیک"
                  />
                </>
              ) : (
                <p className="text-xs text-muted">برای شهرستان‌ها از بخش «کد رهگیری پست» استفاده کنید.</p>
              )}
            </div>
          </details>
        )}
        <label className="block text-xs text-muted" htmlFor="status-note">یادداشت (اختیاری)</label>
        <textarea
          id="status-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none"
          placeholder="مثلاً: بسته‌بندی مجدد قبل از ارسال"
        />
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={sendSms}
            onChange={(e) => setSendSms(e.target.checked)}
            className="accent-[#C9A24B]"
          />
          ارسال پیامک اطلاع‌رسانی به مشتری
        </label>
      </section>

      <section className="space-y-3 rounded-xl border border-elevated bg-surface p-4" aria-label="کد رهگیری و بازگشت وجه">
        <h2 className="text-sm font-bold text-foreground">کد رهگیری پست</h2>
        <div className="flex gap-2">
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            dir="ltr"
            className={`${field} flex-1`}
            aria-label="کد رهگیری"
            placeholder="Tracking code"
          />
          <button
            onClick={saveTracking}
            disabled={pending}
            className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light disabled:opacity-50"
          >
            ذخیره
          </button>
        </div>

        {canRefund && (
          <>
            <h2 className="pt-2 text-sm font-bold text-foreground">بازگشت وجه</h2>
            <button
              onClick={refund}
              disabled={pending}
              className="rounded-lg border border-red-500/50 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              ثبت بازگشت وجه (خارج از درگاه)
            </button>
          </>
        )}
      </section>
    </div>
  );
}
