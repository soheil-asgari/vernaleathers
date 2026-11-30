/**
 * Supabase connectivity + storage verification.
 * Usage: npm run db:verify
 *
 * Checks:
 *  1. Prisma connects through DATABASE_URL (transaction pooler) and counts products.
 *  2. Storage driver (STORAGE_DRIVER=supabase) uploads and deletes a test file.
 */
import { prisma } from "../src/lib/prisma";
import { getStorage, validateImageFile } from "../src/lib/storage";
import { getEnv } from "../src/lib/env";

async function main() {
  const env = getEnv();
  console.log("STORAGE_DRIVER:", env.STORAGE_DRIVER);
  console.log("SUPABASE_URL:", env.NEXT_PUBLIC_SUPABASE_URL ?? "(not set)");

  // 1. Database
  const productCount = await prisma.product.count();
  const categoryCount = await prisma.category.count();
  const userCount = await prisma.user.count();
  console.log(`✔ DB connected — products: ${productCount}, categories: ${categoryCount}, users: ${userCount}`);

  // 2. Storage (only meaningful with STORAGE_DRIVER=supabase)
  if (env.STORAGE_DRIVER !== "supabase") {
    console.log("ℹ STORAGE_DRIVER != supabase — skipping bucket test.");
  } else {
    // tiny 1x1 webp test image
    const png1x1 = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64"
    );
    const storage = getStorage();
    const url = await storage.save(png1x1, "verify-test.png", "image/png");
    console.log("✔ Uploaded test image:", url);
    await storage.remove(url);
    console.log("✔ Deleted test image.");
  }

  await prisma.$disconnect();
  console.log("All checks passed.");
}

main().catch((e) => {
  console.error("✘ Verification failed:", e);
  process.exit(1);
});
