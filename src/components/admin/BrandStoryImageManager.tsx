"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { uploadBrandStoryImageAction, removeBrandStoryImageAction } from "@/app/(admin)/admin/settings/brand-story-actions";
import { toast } from "@/components/ui/Toast";

/**
 * Brand story image manager in admin settings: upload (square 800x800 webp
 * crop via the storage abstraction) and remove. Image URL is stored in the
 * store settings immediately; the homepage is revalidated by the actions.
 */
export function BrandStoryImageManager({ initialUrl }: { initialUrl: string }) {
  const [url, setUrl] = useState<string | null>(initialUrl || null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadBrandStoryImageAction(fd);
    setBusy(false);
    if (!res.ok || !res.url) {
      toast.error(res.error ?? "آپلود ناموفق بود.");
      return;
    }
    setUrl(res.url);
    toast.success("تصویر داستان ورنا ذخیره شد.");
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    const res = await removeBrandStoryImageAction();
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "حذف ناموفق بود.");
      return;
    }
    setUrl(null);
    toast.success("تصویر حذف شد.");
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-gold/20 bg-elevated">
        {url ? (
          <Image src={url} alt="تصویر داستان ورنا" fill sizes="96px" className="object-cover" unoptimized={url.startsWith("/uploads/")} />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted">بدون تصویر</div>
        )}
      </div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="text-sm text-gold underline disabled:opacity-50"
        >
          {busy ? "…" : url ? "تغییر تصویر" : "انتخاب تصویر"}
        </button>
        {url && (
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="block text-sm text-red-400 hover:underline disabled:opacity-50"
          >
            حذف تصویر
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void upload(e.target.files?.[0])}
          aria-label="انتخاب تصویر بخش داستان ورنا"
        />
        <p className="text-[11px] text-muted">تصویر مربع (۸۰۰×۸۰۰) برش می‌خورد و به webp تبدیل می‌شود.</p>
      </div>
    </div>
  );
}
