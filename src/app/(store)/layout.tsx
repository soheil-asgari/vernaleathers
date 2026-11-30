import { StoreHeader } from "@/components/layout/StoreHeader";
import { Footer } from "@/components/layout/Footer";

// The store header reads session cookies and the category tree on every request,
// so all storefront pages render dynamically — no DB access at build time.
export const dynamic = "force-dynamic";

export default function StoreLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
