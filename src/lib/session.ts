import "server-only";

import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { getUserFromSession, SESSION_COOKIE } from "./auth";

/** Current signed-in user for server components / actions (or null). */
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const user = await getUserFromSession(token);
  if (!user) return null;
  return { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role };
}

/** Get or create the DB cart for the current user. */
export async function getUserCart(userId: string) {
  let cart = await prisma.cart.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  if (!cart) {
    cart = await prisma.cart.create({ data: { userId } });
  }
  return cart;
}

export { SESSION_COOKIE };
export { prisma };
