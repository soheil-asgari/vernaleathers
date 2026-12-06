import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthTabs } from "@/components/auth/AuthTabs";
import { resolvePostLoginRedirect } from "@/lib/redirect";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "ورود و ثبت‌نام",
  description: "ورود به حساب کاربری فروشگاه ورنا با شماره موبایل و کد یکبار مصرف.",
  robots: { index: false, follow: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(resolvePostLoginRedirect(user.role, next));

  return (
    <div className="container-site flex justify-center py-16">
      <div className="w-full max-w-md rounded-xl border border-elevated bg-surface p-8">
        <h1 className="mb-2 text-center font-display text-2xl text-gold-light">ورود و ثبت‌نام</h1>
        <p className="mb-8 text-center text-sm text-muted">
          به حساب کاربری ورنا خوش آمدید؛ با شماره موبایل یا ایمیل وارد شوید.
        </p>
        <AuthTabs nextPath={next} />
      </div>
    </div>
  );
}
