"use client";

import { useState, useTransition } from "react";
import { saveStaticPageAction } from "../actions";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { toast } from "@/components/ui/Toast";

interface Props {
  slug: string;
  label: string;
  href: string;
  initialTitle: string;
  initialBody: string;
}

/** Editor for a static storefront page; uses the same rich-text editor as product descriptions. */
export function StaticPageEditor({ slug, label, href, initialTitle, initialBody }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    if (!title.trim()) return setError("عنوان الزامی است.");
    if (!body.trim()) return setError("محتوای صفحه الزامی است.");
    startTransition(async () => {
      const res = await saveStaticPageAction(slug, { title, bodyHtml: body });
      if (!res.ok) setError(res.error ?? "خطا در ذخیره صفحه");
      else toast.success("صفحه ذخیره شد");
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="max-w-3xl space-y-5 rounded-xl border border-elevated bg-surface p-6"
    >
      <div>
        <label htmlFor="page-title" className="mb-1 block text-xs text-muted">
          عنوان صفحه
        </label>
        <input
          id="page-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none"
        />
      </div>
      <RichTextEditor value={body} onChange={setBody} label={`محتوای صفحه ${label}`} />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gold px-5 py-2 text-sm font-bold text-background transition-colors hover:bg-gold-light disabled:opacity-60"
        >
          {pending ? "در حال ذخیره…" : "ذخیره"}
        </button>
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-xs text-muted hover:text-gold">
          مشاهده صفحه در فروشگاه ↗
        </a>
      </div>
    </form>
  );
}
