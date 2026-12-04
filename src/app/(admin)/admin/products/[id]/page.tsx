import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { ProductEditor } from "./ProductEditor";
import type { ProductEditorData } from "./actions";

export const metadata = { title: "ویرایش محصول" };

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminProductEditPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "new";
  const categories = await prisma.category.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  let initial: ProductEditorData;
  if (isNew) {
    initial = {
      sku: "",
      name: "",
      slug: "",
      descriptionHtml: "",
      shortDescription: "",
      price: 0,
      compareAtPrice: null,
      gender: "UNISEX",
      categoryId: "",
      material: "",
      color: "",
      dimensions: "",
      weight: null,
      seoTitle: "",
      seoDescription: "",
      isActive: true,
      isFeatured: false,
      variants: [{ color: "", sku: "", stock: 0 }],
      images: [],
    };
  } else {
    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        sku: true,
        name: true,
        slug: true,
        description: true,
        shortDescription: true,
        price: true,
        compareAtPrice: true,
        gender: true,
        categoryId: true,
        material: true,
        color: true,
        dimensions: true,
        weight: true,
        seoTitle: true,
        seoDescription: true,
        isActive: true,
        isFeatured: true,
        variants: { select: { id: true, color: true, sku: true, stock: true } },
        images: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, alt: true } },
      },
    });
    if (!product) notFound();
    initial = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      slug: product.slug,
      descriptionHtml: product.description,
      shortDescription: product.shortDescription,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      gender: product.gender,
      categoryId: product.categoryId,
      material: product.material,
      color: product.color,
      dimensions: product.dimensions,
      weight: product.weight,
      seoTitle: product.seoTitle ?? "",
      seoDescription: product.seoDescription ?? "",
      isActive: product.isActive,
      isFeatured: product.isFeatured,
      variants: product.variants.map((v) => ({ id: v.id, color: v.color, sku: v.sku, stock: v.stock })),
      images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    };
  }

  return (
    <div className="space-y-6">
      <nav aria-label="مسیر" className="text-sm text-muted">
        <Link href="/admin/products" className="hover:text-gold">محصولات</Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{isNew ? "محصول جدید" : initial.name}</span>
      </nav>
      <ProductEditor initial={initial} categories={categories} isNew={isNew} />
    </div>
  );
}
