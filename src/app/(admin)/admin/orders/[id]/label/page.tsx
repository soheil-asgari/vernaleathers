import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalali } from "@/lib/jalali";
import { toFa } from "@/lib/toFa";
import { getSettings } from "@/lib/settings";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "برچسب ارسال" };

/** Print-friendly shipping label (10×15 cm). */
export default async function LabelPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: { user: { select: { name: true, phone: true } }, items: { select: { quantity: true } } },
    }),
    getSettings(),
  ]);
  if (!order) notFound();

  const address = safeParse(order.addressJson);
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="mx-auto my-8 w-[10cm] bg-white p-6 text-black print:my-0 print:shadow-none">
      <script
        dangerouslySetInnerHTML={{ __html: "window.addEventListener('load', () => window.print())" }}
      />
      <header className="border-b-2 border-black pb-2 text-center">
        <h1 className="text-lg font-bold">برچسب پستی — {settings.storeName}</h1>
        <p className="text-xs">فرستاده: {settings.supportPhone}</p>
      </header>

      <section className="mt-4 space-y-1 text-sm">
        <h2 className="font-bold">گیرنده</h2>
        <p className="text-base font-bold">{address?.fullName ?? order.user?.name ?? "—"}</p>
        <p dir="ltr">{address?.phone ?? order.user?.phone ?? ""}</p>
        {address && (
          <p className="leading-6">
            {address.province}، {address.city}
            <br />
            {address.addressLine}
            <br />
            کد پستی: <span dir="ltr">{address.postalCode}</span>
          </p>
        )}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-2 border-t border-black pt-3 text-sm">
        <p>شماره سفارش: <span dir="ltr">{order.orderNumber}</span></p>
        <p>تعداد اقلام: {toFa(itemCount)}</p>
        <p>تاریخ: {formatJalali(order.createdAt)}</p>
        <p>وزن تقریبی: —</p>
      </section>

      {order.trackingCode && (
        <p className="mt-4 border-t border-black pt-3 text-center text-sm">
          کد رهگیری: <span dir="ltr" className="font-bold">{order.trackingCode}</span>
        </p>
      )}
      <style>{`@media print { body > *:not(.mx-auto) { display: none } @page { margin: 0.5cm } }`}</style>
    </div>
  );
}

function safeParse(json: string): {
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressLine: string;
} | null {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
