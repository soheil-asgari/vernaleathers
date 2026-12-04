import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { PaymentFailedClient } from "@/components/payment/PaymentFailedClient";

interface Props {
  searchParams: Promise<{ order?: string; reason?: string; error?: string }>;
}

export const metadata = { title: "پرداخت ناموفق", robots: { index: false, follow: true } };

export default async function PaymentStatusPage({ searchParams }: Props) {
  const sp = await searchParams;
  const reason =
    sp.error === "missing-authority"
      ? "اطلاعات بازگشتی از درگاه پرداخت ناقص است."
      : sp.reason;
  return (
    <div className="container-site py-16">
      <Breadcrumb
        items={[
          { label: "خانه", href: "/" },
          { label: "سبد خرید", href: "/cart" },
          { label: "نتیجه پرداخت" },
        ]}
      />
      <PaymentFailedClient orderNumber={sp.order} reason={reason} />
    </div>
  );
}
