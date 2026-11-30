import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { Role } from "@/lib/constants";
import { formatJalali } from "@/lib/jalali";
import { toFa } from "@/lib/toFa";
import { AdminsManager } from "./AdminsManager";
import { AuditLogViewer } from "./AuditLogViewer";

export const metadata = { title: "مدیران و فعالیت‌ها" };

export default async function AdminAccountsPage() {
  const admin = await requireAdmin();
  const admins = await prisma.user.findMany({
    where: { role: Role.ADMIN },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, phone: true, createdAt: true },
  });
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { admin: { select: { name: true } } },
  });

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl text-gold-light">مدیران فروشگاه</h1>
      <AdminsManager
        admins={admins.map((a) => ({
          id: a.id,
          name: a.name,
          phone: a.phone,
          joined: formatJalali(a.createdAt),
        }))}
        currentAdminId={admin.id}
      />

      <h2 className="font-display text-xl text-gold-light">گزارش فعالیت مدیران (AuditLog)</h2>
      <AuditLogViewer
        logs={logs.map((l) => ({
          id: l.id,
          adminName: l.admin.name,
          action: l.action,
          entity: l.entity,
          entityId: l.entityId,
          at: formatJalali(l.createdAt),
          diff: l.diff,
        }))}
        total={toFa(logs.length)}
      />
    </div>
  );
}
