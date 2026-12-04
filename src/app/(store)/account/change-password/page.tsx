import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = { title: "تغییر رمز عبور" };

interface Props {
  searchParams?: Promise<{ forced?: string }>;
}

export default async function ChangePasswordPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/account/change-password");
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser) redirect("/auth/login");

  const sp = (await searchParams) ?? {};
  const forced = dbUser.mustChangePassword === true || sp.forced === "1";

  return (
    <div className="container-site flex justify-center py-16">
      <div className="w-full max-w-md rounded-xl border border-elevated bg-surface p-8">
        <h1 className="mb-2 text-center font-display text-2xl text-gold-light">تغییر رمز عبور</h1>
        {forced ? (
          <p className="mb-8 rounded-lg border border-gold/40 bg-gold/10 p-3 text-center text-sm text-gold-light" role="alert">
            برای امنیت حساب، ابتدا باید رمز عبور اولیه را تغییر دهید.
          </p>
        ) : (
          <p className="mb-8 text-center text-sm text-muted">رمز عبور جدیدی برای حساب خود انتخاب کنید.</p>
        )}
        <ChangePasswordForm forced={forced} />
      </div>
    </div>
  );
}
