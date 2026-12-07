"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ProductImage } from "@/components/ui/ProductImage";
import { toast } from "@/components/ui/Toast";
import { savePostAction, uploadCoverImageAction, deletePostAction } from "../actions";

interface Props {
  id: string | null;
  initial: {
    title: string;
    slug: string;
    excerpt: string;
    bodyHtml: string;
    coverImage: string | null;
    coverImageAlt: string | null;
    seoTitle: string;
    seoDescription: string;
    isPublished: boolean;
  };
}

/**
 * Blog post editor: title, slug, excerpt, rich-text body, cover image upload,
 * SEO fields and publish toggle. Cover images upload via a server action and
 * persist to the same storage driver as product images.
 */
export function PostEditor({ id, initial }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [body, setBody] = useState(initial.bodyHtml);
  const [coverImage, setCoverImage] = useState(initial.coverImage);
  const [coverAlt, setCoverAlt] = useState(initial.coverImageAlt ?? "");
  const [seoTitle, setSeoTitle] = useState(initial.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initial.seoDescription);
  const [isPublished, setIsPublished] = useState(initial.isPublished);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadCover = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadCoverImageAction(fd);
    setUploading(false);
    if (res.ok && res.url) {
      setCoverImage(res.url);
      toast.success("تصویر آپلود شد");
    } else {
      toast.error(res.error ?? "آپلود ناموفق بود");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const submit = (publish: boolean) => {
    setError(null);
    if (!title.trim()) return setError("عنوان الزامی است.");
    if (!excerpt.trim()) return setError("خلاصه مقاله الزامی است.");
    if (!body.trim()) return setError("محتوای مقاله الزامی است.");
    startTransition(async () => {
      const res = await savePostAction(id, {
        title,
        slug,
        excerpt,
        bodyHtml: body,
        seoTitle,
        seoDescription,
        isPublished: publish,
      });
      if (!res.ok) {
        setError(res.error ?? "خطا در ذخیره مقاله");
        return;
      }
      toast.success(publish ? "مقاله منتشر شد" : "پیش‌نویس ذخیره شد");
      // New post: switch the URL to the editor for the created record.
      if (!id && res.slug) {
        router.replace(`/admin/blog/${res.slug}`);
      }
      router.refresh();
    });
  };

  const remove = () => {
    if (!id) return;
    if (!confirm("این مقاله برای همیشه حذف شود؟")) return;
    startTransition(async () => {
      const res = await deletePostAction(id);
      if (res.ok) {
        toast.success("مقاله حذف شد");
        router.push("/admin/blog");
        router.refresh();
      } else {
        toast.error(res.error ?? "حذف ناموفق بود");
      }
    });
  };

  const inputCls =
    "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(isPublished);
      }}
      className="max-w-3xl space-y-5"
    >
      <div className="space-y-5 rounded-xl border border-elevated bg-surface p-6">
        <div>
          <label htmlFor="post-title" className="mb-1 block text-xs text-muted">عنوان مقاله</label>
          <input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="post-slug" className="mb-1 block text-xs text-muted">نامک (آدرس: /blog/…)</label>
          <input
            id="post-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            dir="ltr"
            placeholder="leather-care-guide"
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="post-excerpt" className="mb-1 block text-xs text-muted">خلاصه مقاله</label>
          <textarea
            id="post-excerpt"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm leading-7 text-foreground focus:border-gold focus:outline-none"
          />
        </div>
        <RichTextEditor value={body} onChange={setBody} label="محتوای مقاله" />
      </div>

      <div className="space-y-4 rounded-xl border border-elevated bg-surface p-6">
        <p className="font-bold text-foreground">تصویر شاخص</p>
        {coverImage && (
          <ProductImage src={coverImage} alt={coverAlt || title || "تصویر شاخص"} width={600} height={338} className="aspect-video w-full max-w-sm" />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => uploadCover(e.target.files?.[0])}
            className="hidden"
            id="cover-input"
            aria-label="انتخاب تصویر شاخص"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="rounded-lg border border-gold px-4 py-2 text-sm text-gold transition-colors hover:bg-gold/10 disabled:opacity-60"
          >
            {uploading ? "در حال آپلود…" : coverImage ? "تغییر تصویر" : "انتخاب تصویر"}
          </button>
          {coverImage && (
            <button
              type="button"
              onClick={() => setCoverImage(null)}
              className="rounded-lg border border-elevated px-4 py-2 text-sm text-muted transition-colors hover:border-red-400 hover:text-red-400"
            >
              حذف تصویر
            </button>
          )}
        </div>
        <div>
          <label htmlFor="cover-alt" className="mb-1 block text-xs text-muted">متن جایگزین تصویر (alt — برای سئو)</label>
          <input id="cover-alt" value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} className={inputCls} />
        </div>
      </div>

      <div className="space-y-4 rounded-xl border border-elevated bg-surface p-6">
        <p className="font-bold text-foreground">سئو</p>
        <div>
          <label htmlFor="seo-title" className="mb-1 block text-xs text-muted">عنوان سئو (خالی = عنوان مقاله)</label>
          <input id="seo-title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="seo-desc" className="mb-1 block text-xs text-muted">توضیح سئو (خالی = خلاصه مقاله)</label>
          <textarea
            id="seo-desc"
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm leading-7 text-foreground focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-gold" />
          منتشر شده
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gold px-5 py-2 text-sm font-bold text-background transition-colors hover:bg-gold-light disabled:opacity-60"
        >
          {pending ? "در حال ذخیره…" : "ذخیره"}
        </button>
        {!isPublished && (
          <button
            type="button"
            disabled={pending}
            onClick={() => submit(true)}
            className="rounded-lg border border-gold px-5 py-2 text-sm text-gold transition-colors hover:bg-gold/10 disabled:opacity-60"
          >
            ذخیره و انتشار
          </button>
        )}
        {id && (
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="flex items-center gap-1.5 rounded-lg border border-elevated px-4 py-2 text-sm text-muted transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-60"
          >
            <Trash2 size={16} aria-hidden />
            حذف مقاله
          </button>
        )}
        {slug && (
          <a href={`/blog/${slug}`} target="_blank" rel="noopener noreferrer" className="text-xs text-muted hover:text-gold">
            مشاهده در فروشگاه ↗
          </a>
        )}
      </div>
    </form>
  );
}
