import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { PaymentFailedClient } from "@/components/payment/PaymentFailedClient";

interface Props {
  searchParams: { order?: string; reason?: string };
}

export const metadata = { title: "پرداخت ناموفق | ورنا", robots: { index: false, follow: true } };

export default function PaymentFailedPage({ searchParams }: Props) {
  return (
    <div className="container-site py-16">
      <Breadcrumb
        items={[
          { label: "خانه", href: "/" },
          { label: "سبد خرید", href: "/cart" },
          { label: "نتیجه پرداخت" },
        ]}
      />
      <PaymentFailedClient orderNumber={searchParams.order} reason={searchParams.reason} />
    </div>
  );
}
