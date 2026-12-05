"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MapPin, Truck, ListOrdered } from "lucide-react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { IRAN_PROVINCES } from "@/lib/iranRegions";
import { placeOrderAction } from "@/app/(store)/checkout/actions";
import { startPaymentAction } from "@/app/(store)/payment/actions";
import { cn } from "@/lib/cn";

interface Line {
  id: string;
  productId: string;
  variantId: string | null;
  name: string;
  color?: string;
  price: number;
  quantity: number;
  image: string | null;
}

interface AddressRecord {
  id: string;
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressLine: string;
}

interface Props {
  lines: Line[];
  addresses: AddressRecord[];
  shippingStandard: number;
  shippingExpress: number;
  freeShippingThreshold: number;
}

const steps = [
  { id: 1, label: "آدرس تحویل", icon: MapPin },
  { id: 2, label: "روش ارسال", icon: Truck },
  { id: 3, label: "تأیید و پرداخت", icon: ListOrdered },
] as const;

export function CheckoutClient({
  lines,
  addresses,
  shippingStandard,
  shippingExpress,
  freeShippingThreshold,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [placing, setPlacing] = useState(false);

  // Discount code: only the CODE travels to the server; the discount amount
  // is always computed server-side from the real cart.
  const [codeInput, setCodeInput] = useState("");
  const [checkingCode, setCheckingCode] = useState(false);
  const [discountCode, setDiscountCode] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);

  // Address step
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    addresses.length > 0 ? addresses[0].id : null
  );
  const [showNewForm, setShowNewForm] = useState(addresses.length === 0);
  const [newAddress, setNewAddress] = useState({
    fullName: "",
    phone: "",
    province: "",
    city: "",
    postalCode: "",
    addressLine: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Shipping step
  const [shipping, setShipping] = useState<"STANDARD" | "EXPRESS">("STANDARD");

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.price * l.quantity, 0), [lines]);
  const freeShipping = subtotal >= freeShippingThreshold;
  const shippingCost = freeShipping
    ? 0
    : shipping === "EXPRESS"
      ? shippingExpress
      : shippingStandard;
  const total = subtotal + shippingCost;

  const provinces = Object.keys(IRAN_PROVINCES);

  const validateNewAddress = (): string | null => {
    if (newAddress.fullName.trim().length < 2) return "نام گیرنده را وارد کنید";
    if (!/^09\d{9}$/.test(newAddress.phone.replace(/\D/g, ""))) return "شماره موبایل معتبر نیست";
    if (!newAddress.province) return "استان را انتخاب کنید";
    if (!newAddress.city) return "شهر را انتخاب کنید";
    if (!/^\d{10}$/.test(newAddress.postalCode.replace(/\D/g, ""))) return "کد پستی باید ۱۰ رقم باشد";
    if (newAddress.addressLine.trim().length < 10) return "نشانی را کامل وارد کنید";
    return null;
  };

  const goStep2 = () => {
    if (!showNewForm && selectedAddressId) return setStep(2);
    if (showNewForm) {
      const err = validateNewAddress();
      if (err) return setFormError(err);
      return setStep(2);
    }
    setFormError("آدرس تحویل را انتخاب کنید.");
  };

  const checkCode = async () => {
    if (!codeInput.trim()) return;
    setCheckingCode(true);
    try {
      const res = await fetch("/api/cart/discount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeInput }),
      });
      const data = await res.json();
      if (!data.ok) {
        toast.error(data.error ?? "کد تخفیف معتبر نیست");
        return;
      }
      setDiscountCode(data.code);
      setDiscountAmount(data.discount);
      toast.success("کد تخفیف اعمال شد");
    } finally {
      setCheckingCode(false);
    }
  };

  const placeOrder = async () => {
    setPlacing(true);
    const res = await placeOrderAction({
      addressId: showNewForm ? undefined : selectedAddressId ?? undefined,
      newAddress: showNewForm ? newAddress : undefined,
      shipping,
      discountCode: discountCode ?? undefined,
    });
    if (!res.ok) {
      setPlacing(false);
      toast.error(res.error ?? "خطا در ثبت سفارش");
      return;
    }
    // Start the ZarinPal payment; redirect to the gateway StartPay URL.
    const pay = await startPaymentAction(res.orderNumber!);
    if (!pay.ok || !pay.redirectUrl) {
      setPlacing(false);
      toast.error(pay.error ?? "خطا در اتصال به درگاه پرداخت");
      router.push(`/payment/failed?order=${res.orderNumber}`);
      return;
    }
    window.location.href = pay.redirectUrl;
  };

  return (
    <div className="container-site py-10">
      <Breadcrumb items={[{ label: "خانه", href: "/" }, { label: "سبد خرید", href: "/cart" }, { label: "تسویه حساب" }]} />
      <h1 className="mt-4 font-display text-3xl text-gold-light">تسویه حساب</h1>

      {/* Step indicator */}
      <ol className="mt-8 flex items-center gap-2" aria-label="مراحل خرید">
        {steps.map((s, i) => (
          <li key={s.id} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border text-sm",
                step > s.id
                  ? "border-gold bg-gold text-background"
                  : step === s.id
                    ? "border-gold text-gold"
                    : "border-elevated text-muted"
              )}
              aria-current={step === s.id ? "step" : undefined}
            >
              {step > s.id ? <Check size={16} aria-hidden /> : toFa(s.id)}
            </span>
            <span className={cn("text-sm", step === s.id ? "font-bold text-foreground" : "text-muted")}>
              {s.label}
            </span>
            {i < steps.length - 1 && <span className="h-px flex-1 bg-elevated" aria-hidden />}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          {/* Step 1: Address */}
          {step === 1 && (
            <section className="space-y-4" aria-label="انتخاب آدرس">
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-xl border bg-surface p-4 transition-colors",
                    selectedAddressId === addr.id && !showNewForm
                      ? "border-gold"
                      : "border-elevated hover:border-gold/40"
                  )}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={selectedAddressId === addr.id && !showNewForm}
                    onChange={() => {
                      setSelectedAddressId(addr.id);
                      setShowNewForm(false);
                      setFormError(null);
                    }}
                    className="mt-1 h-4 w-4 accent-[#C9A24B]"
                  />
                  <div className="text-sm">
                    <p className="font-bold text-foreground">
                      {addr.fullName} — <span dir="ltr">{addr.phone}</span>
                    </p>
                    <p className="mt-1 text-muted">
                      {addr.province}، {addr.city}، {addr.addressLine} — کد پستی {toFa(addr.postalCode)}
                    </p>
                  </div>
                </label>
              ))}

              <label
                className={cn(
                  "flex cursor-pointer gap-3 rounded-xl border bg-surface p-4 transition-colors",
                  showNewForm ? "border-gold" : "border-elevated hover:border-gold/40"
                )}
              >
                <input
                  type="radio"
                  name="address"
                  checked={showNewForm}
                  onChange={() => {
                    setShowNewForm(true);
                    setFormError(null);
                  }}
                  className="mt-1 h-4 w-4 accent-[#C9A24B]"
                />
                <span className="text-sm font-bold text-foreground">افزودن آدرس جدید</span>
              </label>

              {showNewForm && (
                <div className="grid gap-4 rounded-xl border border-elevated bg-surface p-5 sm:grid-cols-2">
                  <Input
                    label="نام و نام خانوادگی گیرنده"
                    value={newAddress.fullName}
                    onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                  />
                  <Input
                    label="شماره موبایل"
                    dir="ltr"
                    inputMode="tel"
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                    placeholder="09123456789"
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="province" className="block text-sm text-foreground/90">استان</label>
                    <select
                      id="province"
                      value={newAddress.province}
                      onChange={(e) => setNewAddress({ ...newAddress, province: e.target.value, city: "" })}
                      className="h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm focus:border-gold focus:outline-none"
                    >
                      <option value="">انتخاب استان…</option>
                      {provinces.map((p) => (
                        <option key={p} value={p} className="bg-surface">{p}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="city" className="block text-sm text-foreground/90">شهر</label>
                    <select
                      id="city"
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      disabled={!newAddress.province}
                      className="h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm focus:border-gold focus:outline-none disabled:opacity-50"
                    >
                      <option value="">انتخاب شهر…</option>
                      {(IRAN_PROVINCES[newAddress.province] ?? []).map((c) => (
                        <option key={c} value={c} className="bg-surface">{c}</option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="کد پستی"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={10}
                    value={newAddress.postalCode}
                    onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="نشانی کامل"
                      value={newAddress.addressLine}
                      onChange={(e) => setNewAddress({ ...newAddress, addressLine: e.target.value })}
                      placeholder="خیابان، کوچه، پلاک، واحد"
                    />
                  </div>
                </div>
              )}

              {formError && <p className="text-sm text-red-400">{formError}</p>}

              <Button size="lg" onClick={goStep2}>ادامه به روش ارسال</Button>
            </section>
          )}

          {/* Step 2: Shipping */}
          {step === 2 && (
            <section className="space-y-4" aria-label="انتخاب روش ارسال">
              {(
                [
                  {
                    id: "STANDARD" as const,
                    name: "پست پیشتاز",
                    desc: "تحویل ۲ تا ۵ روز کاری",
                    cost: shippingStandard,
                  },
                  {
                    id: "EXPRESS" as const,
                    name: "پیک اکسپرس",
                    desc: "تحویل سریع در تهران و کلان‌شهرها",
                    cost: shippingExpress,
                  },
                ]
              ).map((opt) => (
                <label
                  key={opt.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border bg-surface p-4 transition-colors",
                    shipping === opt.id ? "border-gold" : "border-elevated hover:border-gold/40"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shipping"
                      checked={shipping === opt.id}
                      onChange={() => setShipping(opt.id)}
                      className="h-4 w-4 accent-[#C9A24B]"
                    />
                    <span>
                      <span className="block font-bold text-foreground">{opt.name}</span>
                      <span className="block text-xs text-muted">{opt.desc}</span>
                    </span>
                  </span>
                  <span className="text-sm font-bold text-gold">
                    {freeShipping ? <span className="text-gold-light">رایگان</span> : formatPrice(opt.cost)}
                  </span>
                </label>
              ))}

              {freeShipping && (
                <p className="text-sm text-gold-light">
                  خرید شما بالای {formatPrice(freeShippingThreshold)} است؛ ارسال رایگان!
                </p>
              )}

              <div className="flex gap-3">
                <Button variant="outline" size="lg" onClick={() => setStep(1)}>بازگشت</Button>
                <Button size="lg" onClick={() => setStep(3)}>ادامه به تأیید سفارش</Button>
              </div>
            </section>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <section className="space-y-4" aria-label="تأیید سفارش">
              <div className="rounded-xl border border-elevated bg-surface p-5 text-sm">
                <h3 className="mb-2 font-bold text-gold-light">آدرس تحویل</h3>
                {showNewForm ? (
                  <p className="text-muted">
                    {newAddress.fullName} ({newAddress.phone}) — {newAddress.province}، {newAddress.city}،{" "}
                    {newAddress.addressLine}
                  </p>
                ) : (
                  (() => {
                    const a = addresses.find((x) => x.id === selectedAddressId);
                    if (!a) return null;
                    return (
                      <p className="text-muted">
                        {a.fullName} ({a.phone}) — {a.province}، {a.city}، {a.addressLine}
                      </p>
                    );
                  })()
                )}
                <h3 className="mb-2 mt-4 font-bold text-gold-light">روش ارسال</h3>
                <p className="text-muted">
                  {shipping === "EXPRESS" ? "پیک اکسپرس" : "پست پیشتاز"}
                  {freeShipping ? " — رایگان" : ` — ${formatPrice(shippingCost)}`}
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" size="lg" onClick={() => setStep(2)}>بازگشت</Button>
                <Button size="lg" onClick={placeOrder} disabled={placing}>
                  {placing ? "در حال ثبت سفارش…" : "ثبت سفارش و پرداخت"}
                </Button>
              </div>
              <p className="text-xs text-muted">
                پس از ثبت سفارش، به درگاه پرداخت زرین‌پال هدایت می‌شوید. (اتصال درگاه در مرحله بعدی انجام می‌شود)
              </p>
            </section>
          )}
        </div>

        {/* Summary */}
        <aside className="h-fit rounded-xl border border-elevated bg-surface p-5" aria-label="خلاصه سفارش">
          <h2 className="mb-4 font-bold text-gold-light">خلاصه سفارش</h2>
          <ul className="mb-4 space-y-3">
            {lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-foreground/85">
                  {l.name} <span className="text-muted">× {toFa(l.quantity)}</span>
                </span>
                <span className="shrink-0">{formatPrice(l.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mb-4 flex gap-2 border-t border-elevated pt-3">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="کد تخفیف"
              aria-label="کد تخفیف"
              dir="ltr"
              className="flex-1 rounded-lg border border-elevated bg-elevated/40 px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
            />
            <Button size="sm" variant="outline" onClick={checkCode} disabled={checkingCode || !codeInput.trim()}>
              {checkingCode ? "…" : "اعمال"}
            </Button>
          </div>
          <dl className="space-y-2 border-t border-elevated pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">جمع کالاها</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            {discountCode && discountAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">تخفیف (<span dir="ltr">{discountCode}</span>)</dt>
                <dd className="text-gold-light">− {formatPrice(discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">هزینه ارسال</dt>
              <dd>{freeShipping ? "رایگان" : formatPrice(shippingCost)}</dd>
            </div>
            <div className="flex justify-between border-t border-elevated pt-2 text-base font-bold">
              <dt>مبلغ قابل پرداخت</dt>
              <dd className="text-gold">{formatPrice(total - discountAmount)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
