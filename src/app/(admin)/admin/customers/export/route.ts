import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { fetchCustomers, customersToExportRows } from "@/lib/adminCustomers";
import { buildWorkbook, excelResponseHeaders } from "@/lib/excel/exportService";

export const dynamic = "force-dynamic";

/** GET /admin/customers/export — Excel export of all customers. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return new Response("دسترسی ندارید.", { status: 403 });
  }
  const q = req.nextUrl.searchParams.get("q")?.trim() || undefined;
  const customers = await fetchCustomers(q);
  const buf = buildWorkbook(customersToExportRows(customers));
  return new Response(new Uint8Array(buf), { headers: excelResponseHeaders("customers.xlsx") });
}
