import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { getSettings } from "@/lib/settings";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "فاکتور سفارش" };

/** Print-friendly invoice: opens in a new tab, auto-triggers the print dialog. */
export default async function InvoicePage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, phone: true } },
        items: { select: { id: true, nameSnapshot: true, priceSnapshot: true, quantity: true } },
        payments: { where: { status: "SUCCESS" }, take: 1 },
      },
    }),
    getSettings(),
  ]);
  if (!order) notFound();

  const address = safeParse(order.addressJson);

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-black print:p-0">
      <script
        dangerouslySetInnerHTML={{ __html: "window.addEventListener('load', () => window.print())" }}
      />
      <header className="flex items-start justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-2xl font-bold">فاکتور فروش — {settings.storeName}</h1>
          <p className="mt-1 text-sm">
            شماره سفارش: <span dir="ltr">{order.orderNumber}</span>
          </p>
          <p className="text-sm">تاریخ: {formatJalali(order.createdAt)}</p>
        </div>
        <div className="text-left text-sm">
          <p>{settings.supportPhone}</p>
          <p dir="ltr">{settings.supportEmail}</p>
        </div>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-6 text-sm">
        <div>
          <h2 className="mb-1 font-bold">خریدار</h2>
          <p>{order.user?.name ?? address?.fullName ?? "—"}</p>
          <p dir="ltr">{order.user?.phone ?? address?.phone ?? ""}</p>
        </div>
        <div>
          <h2 className="mb-1 font-bold">آدرس</h2>
          {address ? (
            <p>
              {address.province}، {address.city}، {address.addressLine} — کد پستی{" "}
              <span dir="ltr">{address.postalCode}</span>
            </p>
          ) : (
            <p>—</p>
          )}
        </div>
      </section>

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-black text-right">
            <th className="p-2">شرح کالا</th>
            <th className="p-2">قیمت واحد</th>
            <th className="p-2">تعداد</th>
            <th className="p-2">جمع</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id} className="border-b border-gray-300">
              <td className="p-2">{i.nameSnapshot}</td>
              <td className="p-2">{formatPrice(i.priceSnapshot)}</td>
              <td className="p-2">{toFa(i.quantity)}</td>
              <td className="p-2">{formatPrice(i.priceSnapshot * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="text-sm">
          <tr>
            <td colSpan={3} className="p-2 text-left">جمع اقلام</td>
            <td className="p-2">{formatPrice(order.subtotal)}</td>
          </tr>
          <tr>
            <td colSpan={3} className="p-2 text-left">هزینه ارسال</td>
            <td className="p-2">{formatPrice(order.shippingCost)}</td>
          </tr>
          {order.discountTotal > 0 && (
            <tr>
              <td colSpan={3} className="p-2 text-left">تخفیف</td>
              <td className="p-2">− {formatPrice(order.discountTotal)}</td>
            </tr>
          )}
          <tr className="border-t-2 border-black font-bold">
            <td colSpan={3} className="p-2 text-left">مبلغ قابل پرداخت</td>
            <td className="p-2">{formatPrice(order.total)}</td>
          </tr>
        </tfoot>
      </table>

      <footer className="mt-8 text-xs text-gray-600">
        <p>این فاکتور به‌صورت الکترونیکی صادر شده است.</p>
        {order.payments[0]?.refId && (
          <p>
            شماره پیگیری پرداخت: <span dir="ltr">{order.payments[0].refId}</span>
          </p>
        )}
      </footer>
      <style>{`@media print { body > *:not(.mx-auto) { display: none } @page { margin: 1.5cm } }`}</style>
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
