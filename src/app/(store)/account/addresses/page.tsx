import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { AddressManager } from "@/components/account/AddressManager";

export default async function AddressesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: { id: "asc" },
  });

  return <AddressManager initialAddresses={addresses} />;
}
