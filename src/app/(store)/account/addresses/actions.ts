"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { addressSchema, type AddressInput } from "@/lib/validation";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

/** Add a new address for the signed-in user. */
export async function addAddressAction(input: AddressInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ابتدا وارد حساب شوید" };
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await prisma.address.create({ data: { ...parsed.data, userId: user.id } });
  revalidatePath("/account/addresses");
  return { ok: true };
}

/** Update an existing address. */
export async function updateAddressAction(id: string, input: AddressInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ابتدا وارد حساب شوید" };
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, error: "آدرس یافت نشد" };
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await prisma.address.update({ where: { id }, data: parsed.data });
  revalidatePath("/account/addresses");
  return { ok: true };
}

/** Delete an address. */
export async function deleteAddressAction(id: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ابتدا وارد حساب شوید" };
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, error: "آدرس یافت نشد" };
  await prisma.address.delete({ where: { id } });
  revalidatePath("/account/addresses");
  return { ok: true };
}

/** Mark an address as default by moving it to the top of the list. */
export async function setDefaultAddressAction(id: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ابتدا وارد حساب شوید" };
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, error: "آدرس یافت نشد" };
  // Deleting and recreating keeps the model unchanged while reordering by id.
  await prisma.address.delete({ where: { id } });
  await prisma.address.create({
    data: { ...existing, id: undefined as never, userId: user.id },
  });
  revalidatePath("/account/addresses");
  return { ok: true };
}
