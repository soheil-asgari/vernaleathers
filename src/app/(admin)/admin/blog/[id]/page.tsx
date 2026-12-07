import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getPostById } from "@/lib/blog";
import { PostEditor } from "./PostEditor";

export const metadata = { title: "ویرایش مقاله" };

// The editor route is addressed by post id ("new" for creation).
export default async function AdminPostEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  if (id === "new") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl text-gold-light">مقاله جدید</h1>
          <Link href="/admin/blog" className="text-sm text-muted hover:text-gold">
            ← بازگشت به فهرست
          </Link>
        </div>
        <PostEditor
          id={null}
          initial={{
            title: "",
            slug: "",
            excerpt: "",
            bodyHtml: "",
            coverImage: null,
            coverImageAlt: null,
            seoTitle: "",
            seoDescription: "",
            isPublished: false,
          }}
        />
      </div>
    );
  }

  const post = await getPostById(id);
  if (!post) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-gold-light">ویرایش مقاله</h1>
        <Link href="/admin/blog" className="text-sm text-muted hover:text-gold">
          ← بازگشت به فهرست
        </Link>
      </div>
      <PostEditor
        id={post.id}
        initial={{
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          bodyHtml: post.bodyHtml,
          coverImage: post.coverImage,
          coverImageAlt: post.coverImageAlt,
          seoTitle: post.seoTitle ?? "",
          seoDescription: post.seoDescription ?? "",
          isPublished: post.isPublished,
        }}
      />
    </div>
  );
}
